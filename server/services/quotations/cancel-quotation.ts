import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { cancelQuotationSchema } from '../../../shared/validation/quotation'

type Database = ReturnType<typeof drizzle>
type Cancellation = z.output<typeof cancelQuotationSchema>

export async function cancelQuotation(db: Database, sessionId: string, quotationId: string, input: Cancellation) {
  const now = Date.now()
  const eventId = crypto.randomUUID()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason, resulting_version)
      SELECT ?, 'quotation', offer.quotation_id, 'cancel_revision', users.id, ?, ?, offer.revision
      FROM quotation_revisions AS offer
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE offer.quotation_id = ? AND offer.revision = ? AND offer.expires_at > ? AND offer.cancelled_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM quotation_revisions WHERE quotation_id = offer.quotation_id AND revision > offer.revision)
        AND NOT EXISTS (SELECT 1 FROM quotation_decisions WHERE revision_id = offer.id AND decision = 'reject')
        AND users.role IN ('ceo', 'manager')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(eventId, now, input.reason, sessionId, quotationId, input.revision, now, now, now),
    binding.prepare(`
      UPDATE quotation_revisions SET cancelled_at = ?
      WHERE quotation_id = ? AND revision = ? AND EXISTS (SELECT 1 FROM business_audit_events WHERE id = ?)
    `).bind(now, quotationId, input.revision, eventId),
  ])

  return recorded.meta.changes === 1 ? { id: quotationId, revision: input.revision, cancelledAt: now } : null
}
