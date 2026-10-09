import { eq } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { users } from '../../../database/schema/users'
import { hashPassword, verifyPassword } from './password'
import type { resolveSession } from './session'

type Database = ReturnType<typeof drizzle>
type Session = NonNullable<Awaited<ReturnType<typeof resolveSession>>>

/** The caller must resolve the session, validate the passwords, and rate-limit attempts. */
export async function changePassword(db: Database, session: Session, currentPassword: string, newPassword: string) {
  const account = await db.select({ passwordHash: users.passwordHash }).from(users)
    .where(eq(users.id, session.userId)).get()

  if (!account?.passwordHash || !await verifyPassword(currentPassword, account.passwordHash)) {
    return false
  }

  const passwordHash = await hashPassword(newPassword)
  const operationId = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client

  // Claim only if the verified hash and authorizing session remain current.
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO account_password_changes (id, user_id, changed_at)
      SELECT ?, users.id, ? FROM users
      JOIN user_sessions ON user_sessions.user_id = users.id
      WHERE users.id = ? AND users.password_hash = ? AND users.role = ?
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.id = ? AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND (users.role NOT IN ('admin', 'ceo') OR user_sessions.mfa_verified_at IS NOT NULL)
    `).bind(operationId, now, session.userId, account.passwordHash, session.role, session.id, now, now),
    binding.prepare(`
      UPDATE users SET password_hash = ?
      WHERE id = (SELECT user_id FROM account_password_changes WHERE id = ?)
    `).bind(passwordHash, operationId),
    binding.prepare(`
      UPDATE user_sessions SET revoked_at = ?
      WHERE user_id = (SELECT user_id FROM account_password_changes WHERE id = ?)
        AND revoked_at IS NULL
    `).bind(now, operationId),
    binding.prepare(`
      DELETE FROM password_reset_tokens
      WHERE user_id = (SELECT user_id FROM account_password_changes WHERE id = ?)
        AND consumed_at IS NULL
    `).bind(operationId),
    binding.prepare(`
      DELETE FROM totp_enrollment_challenges
      WHERE user_id = (SELECT user_id FROM account_password_changes WHERE id = ?)
    `).bind(operationId),
  ])

  return recorded.meta.changes === 1
}
