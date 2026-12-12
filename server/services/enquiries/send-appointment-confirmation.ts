import type { drizzle } from 'drizzle-orm/d1'
import { z } from 'zod'
import { sendBrevoEmail } from '../auth/send-brevo-email'

type Database = ReturnType<typeof drizzle>
type Config = { apiKey: string, senderEmail: string }

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

export async function sendAppointmentConfirmation(
  db: Database, sessionId: string, enquiryId: string, decisionId: string,
  config: Config, send: typeof fetch = globalThis.fetch,
) {
  if (!config.apiKey.trim() || !z.email().safeParse(config.senderEmail).success) {
    throw new Error('Appointment email configuration is incomplete')
  }
  const now = Date.now()
  const attemptId = crypto.randomUUID()
  const claimed = await db.$client.prepare(`
    INSERT INTO appointment_email_attempts
      (id, decision_id, attempt_number, requested_by, requested_at, status)
    SELECT ?, decision.id, COALESCE((SELECT MAX(attempt_number) FROM appointment_email_attempts
      WHERE decision_id = decision.id), 0) + 1, actor.id, ?, 'claimed'
    FROM appointment_decisions AS decision
    JOIN appointment_requests AS appointment ON appointment.enquiry_id = decision.enquiry_id
    JOIN enquiries AS enquiry ON enquiry.id = appointment.enquiry_id
    JOIN user_sessions AS session ON session.id = ?
    JOIN users AS actor ON actor.id = session.user_id
    WHERE decision.id = ? AND decision.enquiry_id = ? AND decision.decision = 'confirm'
      AND decision.version = (SELECT MAX(version) FROM appointment_decisions
        WHERE enquiry_id = decision.enquiry_id)
      AND enquiry.email IS NOT NULL AND length(trim(enquiry.email)) > 0
      AND NOT EXISTS (SELECT 1 FROM appointment_email_attempts AS existing
        WHERE existing.decision_id = decision.id AND existing.status IN ('claimed', 'accepted'))
      AND (NOT EXISTS (SELECT 1 FROM appointment_email_attempts WHERE decision_id = decision.id)
        OR EXISTS (SELECT 1 FROM appointment_email_attempts AS previous
          JOIN appointment_email_retry_authorizations AS authorization ON authorization.attempt_id = previous.id
          WHERE previous.decision_id = decision.id AND previous.status = 'uncertain'
            AND previous.attempt_number = (SELECT MAX(attempt_number) FROM appointment_email_attempts
              WHERE decision_id = decision.id)))
      AND actor.role IN ('ceo', 'manager', 'staff')
      AND (actor.role <> 'ceo' OR session.mfa_verified_at IS NOT NULL)
      AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
      AND session.revoked_at IS NULL AND session.created_at <= ? AND session.expires_at > ?
    ON CONFLICT DO NOTHING
  `).bind(attemptId, now, sessionId, decisionId, enquiryId, now, now).run()
  if (claimed.meta.changes !== 1) return null

  const details = await db.$client.prepare(`
    SELECT enquiry.reference, enquiry.name, enquiry.email, appointment.kind,
      decision.scheduled_at AS scheduledAt
    FROM appointment_decisions AS decision
    JOIN appointment_requests AS appointment ON appointment.enquiry_id = decision.enquiry_id
    JOIN enquiries AS enquiry ON enquiry.id = appointment.enquiry_id
    WHERE decision.id = ? AND decision.version = (SELECT MAX(version)
      FROM appointment_decisions WHERE enquiry_id = decision.enquiry_id)
  `).bind(decisionId).first<{
    reference: string, name: string, email: string, kind: string, scheduledAt: number
  }>()

  let messageId: string | null = null
  if (details) {
    const visit = details.kind === 'test_drive' ? 'test drive' : 'showroom visit'
    const when = new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Colombo',
    }).format(details.scheduledAt)
    const text = `Hello ${details.name},\n\nYour ${visit} with SSP Motor Trading is confirmed for ${when} (Sri Lanka time).\nReference: ${details.reference}.\n\nSSP Motor Trading`
    try {
      messageId = await sendBrevoEmail(config.apiKey, {
        sender: { email: config.senderEmail, name: 'SSP Motor Trading' },
        to: [{ email: details.email }],
        subject: `SSP Motor Trading ${visit} confirmation`,
        textContent: text,
        htmlContent: `<p>Hello ${escapeHtml(details.name)},</p><p>Your ${visit} with SSP Motor Trading is confirmed for ${escapeHtml(when)} (Sri Lanka time).</p><p>Reference: ${escapeHtml(details.reference)}.</p>`,
      }, send)
    } catch { /* A timeout can occur after provider acceptance; do not send again automatically. */ }
  }
  const status = messageId ? 'accepted' : 'uncertain'
  try {
    const finalized = await db.$client.prepare(`
      UPDATE appointment_email_attempts
      SET status = ?, provider_message_id = ?, resolved_at = ?
      WHERE id = ? AND status = 'claimed'
    `).bind(status, messageId, Date.now(), attemptId).run()
    if (finalized.meta.changes !== 1) return { emailStatus: 'receipt-unrecorded' as const }
  } catch { return { emailStatus: 'receipt-unrecorded' as const } }
  return { emailStatus: status }
}
