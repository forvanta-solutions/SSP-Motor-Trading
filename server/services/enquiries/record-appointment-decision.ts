import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { appointmentDecisionSchema } from '../../../shared/validation/appointment-decision'

type Database = ReturnType<typeof drizzle>
type Input = z.output<typeof appointmentDecisionSchema>

export async function recordAppointmentDecision(db: Database, sessionId: string, enquiryId: string, input: Input) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const [recorded] = await db.$client.batch([
    db.$client.prepare(`
      INSERT INTO appointment_decisions
        (id, enquiry_id, version, decision, scheduled_at, reason, decided_by, decided_at)
      SELECT ?, appointment.enquiry_id, ?, ?, ?, ?, actor.id, ?
      FROM appointment_requests AS appointment
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE appointment.enquiry_id = ?
        AND COALESCE((SELECT MAX(version) FROM appointment_decisions
          WHERE enquiry_id = appointment.enquiry_id), 0) = ?
        AND NOT EXISTS (
          SELECT 1 FROM appointment_email_attempts AS email_attempt
          JOIN appointment_decisions AS previous ON previous.id = email_attempt.decision_id
          WHERE previous.enquiry_id = appointment.enquiry_id AND email_attempt.status = 'claimed'
        )
        AND actor.role IN ('ceo', 'manager', 'staff')
        AND (actor.role <> 'ceo' OR session.mfa_verified_at IS NOT NULL)
        AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.revoked_at IS NULL AND session.created_at <= ? AND session.expires_at > ?
    `).bind(id, input.version + 1, input.decision,
      input.scheduledAt ? Date.parse(input.scheduledAt) : null, input.reason, now,
      sessionId, enquiryId, input.version, now, now),
    db.$client.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT ?, 'appointment', enquiry_id, decision, decided_by, decided_at, version
      FROM appointment_decisions WHERE id = ?
    `).bind(auditId, id),
  ])
  return recorded.meta.changes === 1 ? { version: input.version + 1, decision: input.decision } : null
}
