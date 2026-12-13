import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { authorizeAppointmentEmailRetrySchema } from '../../../shared/validation/appointment-email-retry'

type Database = ReturnType<typeof drizzle>
type Input = z.output<typeof authorizeAppointmentEmailRetrySchema>

export async function authorizePasswordResetEmailRetry(db: Database, sessionId: string, attemptId: string, input: Input) {
  const auditId = crypto.randomUUID()
  const now = Date.now()
  const [authorized] = await db.$client.batch([
    db.$client.prepare(`
      INSERT INTO password_reset_email_retry_authorizations
        (attempt_id, authorized_by, authorized_at, reason, provider_evidence_reference)
      SELECT attempt.id, admin.id, ?, ?, ?
      FROM password_reset_email_attempts AS attempt
      JOIN users AS account ON account.id = attempt.user_id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS admin ON admin.id = session.user_id
      WHERE attempt.id = ? AND attempt.status = 'uncertain'
        AND attempt.id = (SELECT latest.id FROM password_reset_email_attempts AS latest
          WHERE latest.user_id = attempt.user_id ORDER BY latest.requested_at DESC, latest.id DESC LIMIT 1)
        AND account.activated_at IS NOT NULL AND account.disabled_at IS NULL
        AND admin.role = 'admin' AND admin.activated_at IS NOT NULL AND admin.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
      ON CONFLICT (attempt_id) DO NOTHING
    `).bind(now, input.reason, input.providerEvidenceReference, sessionId, attemptId, now, now),
    db.$client.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'password_reset_email_attempt', attempt_id, 'authorize_manual_retry',
        authorized_by, authorized_at, reason
      FROM password_reset_email_retry_authorizations
      WHERE attempt_id = ? AND authorized_at = ?
    `).bind(auditId, attemptId, now),
  ])
  return authorized.meta.changes === 1
}
