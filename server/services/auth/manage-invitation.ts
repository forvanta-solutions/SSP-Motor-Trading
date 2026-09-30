import type { drizzle } from 'drizzle-orm/d1'
import { activeAdminSession } from './admin-session-guard'
import { createInvitationToken } from './invitation-token'
import { digestOpaqueToken } from './opaque-token'

type D1Binding = Parameters<typeof drizzle>[0]
const sessionTokenPattern = /^[0-9a-f]{64}$/

function revokePendingInvitations(binding: D1Binding, userId: string, sessionDigest: string, now: number) {
  return binding.prepare(`
    UPDATE user_invitations
    SET revoked_at = ?
    WHERE user_id = ? AND consumed_at IS NULL AND revoked_at IS NULL
      AND EXISTS (
        SELECT 1 FROM users
        WHERE id = user_invitations.user_id
          AND role <> 'admin' AND activated_at IS NULL AND disabled_at IS NULL
      )
      AND ${activeAdminSession}
  `).bind(now, userId, sessionDigest, now, now)
}

export async function revokeAccountInvitation(binding: D1Binding, sessionToken: string, userId: string) {
  if (!sessionTokenPattern.test(sessionToken)) {
    return false
  }

  const sessionDigest = await digestOpaqueToken(sessionToken)
  const result = await revokePendingInvitations(binding, userId, sessionDigest, Date.now()).run()

  return result.meta.changes > 0
}

/** Server only: the returned token is for the invitation delivery flow. */
export async function replaceAccountInvitation(binding: D1Binding, sessionToken: string, userId: string) {
  if (!sessionTokenPattern.test(sessionToken)) {
    return null
  }

  const sessionDigest = await digestOpaqueToken(sessionToken)
  const invitationId = crypto.randomUUID()
  const { token, tokenDigest, createdAt, expiresAt } = await createInvitationToken()

  const [, replacement] = await binding.batch([
    revokePendingInvitations(binding, userId, sessionDigest, createdAt),
    binding.prepare(`
      INSERT INTO user_invitations (id, user_id, token_digest, created_at, expires_at)
      SELECT ?, id, ?, ?, ?
      FROM users
      WHERE id = ? AND role <> 'admin' AND activated_at IS NULL AND disabled_at IS NULL
        AND EXISTS (SELECT 1 FROM user_invitations WHERE user_id = users.id)
        AND ${activeAdminSession}
    `).bind(invitationId, tokenDigest, createdAt, expiresAt, userId, sessionDigest, createdAt, createdAt),
  ])

  return replacement?.meta.changes === 1 ? { userId, token, expiresAt } : null
}
