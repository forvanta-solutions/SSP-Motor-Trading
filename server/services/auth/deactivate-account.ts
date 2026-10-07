import type { drizzle } from 'drizzle-orm/d1'
import { activeAdminSession } from './admin-session-guard'
import { digestOpaqueToken } from './opaque-token'

type D1Binding = Parameters<typeof drizzle>[0]

export async function deactivateAccount(binding: D1Binding, sessionToken: string, userId: string, reason: string) {
  if (!/^[0-9a-f]{64}$/.test(sessionToken)) {
    return false
  }

  const sessionDigest = await digestOpaqueToken(sessionToken)
  const operationId = crypto.randomUUID()
  const now = Date.now()

  // The audit row identifies the winning operation and gates both following writes.
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO account_deactivations (id, user_id, actor_id, reason, deactivated_at)
      SELECT ?, target.id, actor.user_id, ?, ?
      FROM users AS target CROSS JOIN user_sessions AS actor
      WHERE target.id = ? AND actor.token_digest = ?
        AND target.role IN ('manager', 'staff', 'representative')
        AND target.activated_at IS NOT NULL AND target.disabled_at IS NULL
        AND ${activeAdminSession}
    `).bind(operationId, reason, now, userId, sessionDigest, sessionDigest, now, now),
    binding.prepare(`
      UPDATE users SET disabled_at = ?
      WHERE id = (SELECT user_id FROM account_deactivations WHERE id = ?)
    `).bind(now, operationId),
    binding.prepare(`
      UPDATE user_sessions SET revoked_at = ?
      WHERE user_id = (SELECT user_id FROM account_deactivations WHERE id = ?)
        AND revoked_at IS NULL
    `).bind(now, operationId),
  ])

  return recorded.meta.changes === 1
}
