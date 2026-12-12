import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>
type DeliveryStatus = 'all' | 'claimed' | 'accepted' | 'uncertain'

export async function readAppointmentEmailDelivery(db: Database, page: number, status: DeliveryStatus) {
  const rows = await db.$client.prepare(`
    SELECT attempt.id, attempt.attempt_number AS attemptNumber,
      attempt.requested_at AS requestedAt, attempt.resolved_at AS resolvedAt,
      attempt.status, attempt.provider_message_id AS providerMessageId,
      EXISTS (SELECT 1 FROM appointment_email_retry_authorizations AS authorization
        WHERE authorization.attempt_id = attempt.id) AS retryAuthorized,
      (attempt.status = 'uncertain' AND attempt.attempt_number = (
        SELECT MAX(latest.attempt_number) FROM appointment_email_attempts AS latest
        WHERE latest.decision_id = attempt.decision_id)
        AND NOT EXISTS (SELECT 1 FROM appointment_email_retry_authorizations AS authorization
          WHERE authorization.attempt_id = attempt.id)
        AND EXISTS (SELECT 1 FROM appointment_decisions AS decision
          WHERE decision.id = attempt.decision_id AND decision.decision = 'confirm'
            AND decision.version = (SELECT MAX(current.version) FROM appointment_decisions AS current
              WHERE current.enquiry_id = decision.enquiry_id))) AS canAuthorize
    FROM appointment_email_attempts AS attempt
    WHERE (? = 'all' OR attempt.status = ?)
    ORDER BY attempt.requested_at DESC, attempt.id DESC
    LIMIT 26 OFFSET ?
  `).bind(status, status, (page - 1) * 25).all<{
    id: string, attemptNumber: number, requestedAt: number, resolvedAt: number | null,
    status: 'claimed' | 'accepted' | 'uncertain', providerMessageId: string | null,
    retryAuthorized: number, canAuthorize: number
  }>()
  return { attempts: rows.results.slice(0, 25), hasNextPage: rows.results.length > 25 }
}
