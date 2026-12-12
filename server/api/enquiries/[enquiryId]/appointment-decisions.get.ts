import { z } from 'zod'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const enquiryId = z.uuid().safeParse(getRouterParam(event, 'enquiryId'))
  const page = z.coerce.number().int().min(1).max(100_000).safeParse(getQuery(event).page ?? 1)
  if (!enquiryId.success || !page.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid appointment history request' })
  }
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const result = await db.$client.prepare(`
    SELECT decision.id, decision.version, decision.decision, decision.scheduled_at AS scheduledAt,
      decision.reason, decision.decided_at AS decidedAt, actor.name AS actorName,
      email_attempt.status AS emailStatus,
      EXISTS (SELECT 1 FROM appointment_email_retry_authorizations AS retry
        WHERE retry.attempt_id = email_attempt.id) AS retryAuthorized
    FROM appointment_decisions AS decision
    JOIN users AS actor ON actor.id = decision.decided_by
    LEFT JOIN appointment_email_attempts AS email_attempt ON email_attempt.id = (
      SELECT latest.id FROM appointment_email_attempts AS latest
      WHERE latest.decision_id = decision.id ORDER BY latest.attempt_number DESC LIMIT 1)
    WHERE decision.enquiry_id = ?
    ORDER BY decision.version DESC LIMIT 26 OFFSET ?
  `).bind(enquiryId.data, (page.data - 1) * 25).all<{
    id: string, version: number, decision: 'confirm' | 'reject' | 'reschedule', scheduledAt: number | null,
    reason: string | null, decidedAt: number, actorName: string, emailStatus: 'claimed' | 'accepted' | 'uncertain' | null,
    retryAuthorized: number
  }>()
  const rows = result.results as {
    id: string, version: number, decision: 'confirm' | 'reject' | 'reschedule', scheduledAt: number | null,
    reason: string | null, decidedAt: number, actorName: string, emailStatus: 'claimed' | 'accepted' | 'uncertain' | null,
    retryAuthorized: number
  }[]
  return { decisions: rows.slice(0, 25), hasNextPage: rows.length > 25 }
})
