import type { drizzle } from 'drizzle-orm/d1'

type Binding = Parameters<typeof drizzle>[0]

export async function changePhone(binding: Binding, sessionId: string, phone: string) {
  const operationId = crypto.randomUUID()
  const now = Date.now()
  // Read the previous number inside the batch so concurrent edits preserve the audit history.
  const [, updated] = await binding.batch([
    binding.prepare(`
      INSERT INTO account_phone_changes (id, user_id, previous_phone, new_phone, changed_at)
      SELECT ?, users.id, users.phone, ?, ?
      FROM users JOIN user_sessions ON user_sessions.user_id = users.id
      WHERE user_sessions.id = ? AND users.phone <> ?
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND (users.role NOT IN ('admin', 'ceo') OR user_sessions.mfa_verified_at IS NOT NULL)
    `).bind(operationId, phone, now, sessionId, phone, now, now),
    binding.prepare(`
      UPDATE users SET phone = ?
      WHERE id = (SELECT user_id FROM account_phone_changes WHERE id = ?)
    `).bind(phone, operationId),
  ])

  return updated.meta.changes === 1
}
