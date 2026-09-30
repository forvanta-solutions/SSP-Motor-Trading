import type { drizzle } from 'drizzle-orm/d1'
import { accountInvitationSchema } from '../../../shared/validation/account-invitation'
import { createInvitationToken } from './invitation-token'
import { digestOpaqueToken } from './opaque-token'

/** Server only: the returned token is for the invitation delivery flow. */
export async function inviteAccount(
  binding: Parameters<typeof drizzle>[0],
  sessionToken: string,
  request: unknown,
) {
  if (!/^[0-9a-f]{64}$/.test(sessionToken)) {
    return null
  }

  const parsed = accountInvitationSchema.safeParse(request)

  if (!parsed.success) {
    return null
  }

  const { name, username, email, phone, role } = parsed.data
  const sessionDigest = await digestOpaqueToken(sessionToken)
  const userId = crypto.randomUUID()
  const invitationId = crypto.randomUUID()
  const { token, tokenDigest, createdAt, expiresAt } = await createInvitationToken()
  const now = Date.now()

  const [account] = await binding.batch([
    binding.prepare(`
      INSERT INTO users (id, name, username, email, phone, role)
      SELECT ?, ?, ?, ?, ?, ?
      WHERE EXISTS (
        SELECT 1
        FROM user_sessions
        JOIN users AS inviter ON inviter.id = user_sessions.user_id
        WHERE user_sessions.token_digest = ?
          AND user_sessions.created_at <= ?
          AND user_sessions.expires_at > ?
          AND user_sessions.revoked_at IS NULL
          AND user_sessions.mfa_verified_at IS NOT NULL
          AND inviter.role = 'admin'
          AND inviter.activated_at IS NOT NULL
          AND inviter.disabled_at IS NULL
      )
    `).bind(userId, name, username, email, phone, role, sessionDigest, now, now),
    binding.prepare(`
      INSERT INTO user_invitations
        (id, user_id, token_digest, created_at, expires_at)
      SELECT ?, id, ?, ?, ?
      FROM users
      WHERE id = ?
    `).bind(invitationId, tokenDigest, createdAt, expiresAt, userId),
  ])

  return account?.meta.changes === 1 ? { userId, token, expiresAt } : null
}
