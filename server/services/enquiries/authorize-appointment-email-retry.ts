import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { authorizeAppointmentEmailRetrySchema } from '../../../shared/validation/appointment-email-retry'

type Database = ReturnType<typeof drizzle>
type Input = z.output<typeof authorizeAppointmentEmailRetrySchema>

export async function authorizeAppointmentEmailRetry(
  db: Database, sessionId: string, attemptId: string, input: Input,
) {
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [authorized] = await binding.batch([
    binding.prepare(`
      INSERT INTO appointment_email_retry_authorizations
        (id, attempt_id, authorized_by, authorized_at, reason, provider_evidence_reference)
      SELECT ?, attempt.id, admin.id, ?, ?, ?
      FROM appointment_email_attempts AS attempt
      JOIN appointment_decisions AS decision ON decision.id = attempt.decision_id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS admin ON admin.id = session.user_id
      WHERE attempt.id = ? AND attempt.status = 'uncertain' AND decision.decision = 'confirm'
        AND decision.version = (SELECT MAX(version) FROM appointment_decisions
          WHERE enquiry_id = decision.enquiry_id)
        AND attempt.attempt_number = (SELECT MAX(attempt_number) FROM appointment_email_attempts
          WHERE decision_id = decision.id)
        AND admin.role = 'admin' AND admin.activated_at IS NOT NULL AND admin.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
      ON CONFLICT (attempt_id) DO NOTHING
    `).bind(id, now, input.reason, input.providerEvidenceReference, sessionId, attemptId, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'appointment_email_attempt', attempt_id, 'authorize_manual_retry',
        authorized_by, authorized_at, reason
      FROM appointment_email_retry_authorizations WHERE id = ?
    `).bind(auditId, id),
  ])
  return authorized.meta.changes === 1
}
