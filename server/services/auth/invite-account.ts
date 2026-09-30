import type { drizzle } from 'drizzle-orm/d1'
import { accountInvitationSchema } from '../../../shared/validation/account-invitation'
import { activeAdminSession } from './admin-session-guard'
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
      WHERE ${activeAdminSession}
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
