import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { reviewHandoverSchema } from '../../../shared/validation/handover'

export async function reviewHandover(
  db: ReturnType<typeof drizzle>, sessionId: string, saleId: string,
  input: z.output<typeof reviewHandoverSchema>,
) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [reviewed] = await binding.batch([
    binding.prepare(`
      INSERT INTO sale_handover_reviews (
        id, handover_id, handover_version, decision, reason, reviewed_by, reviewed_at
      )
      SELECT ?, handover.id, handover.version, ?, ?, users.id, ?
      FROM sale_handovers AS handover
      JOIN sales ON sales.id = handover.sale_id
      JOIN sale_confirmations ON sale_confirmations.sale_id = sales.id
      JOIN sale_handover_submissions AS submission ON submission.handover_id = handover.id
        AND submission.handover_version = handover.version
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE handover.sale_id = ? AND handover.version = ? AND sales.status = 'draft'
        AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
        AND NOT EXISTS (SELECT 1 FROM sale_handover_reviews
          WHERE handover_id = handover.id AND handover_version = handover.version)
        AND users.role IN ('ceo', 'manager') AND users.activated_at IS NOT NULL
        AND users.disabled_at IS NULL
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(id, input.decision, input.reason, now, sessionId, saleId, input.version, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, reason, resulting_version
      )
      SELECT ?, 'handover', handover_id, 'review_' || decision, reviewed_by,
        reviewed_at, reason, handover_version
      FROM sale_handover_reviews WHERE id = ?
    `).bind(auditId, id),
  ])
  return reviewed.meta.changes === 1
}
