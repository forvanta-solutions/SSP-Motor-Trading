import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { decideQuotationSchema } from '../../../shared/validation/quotation'

type Database = ReturnType<typeof drizzle>
type Decision = z.output<typeof decideQuotationSchema>

export async function decideQuotation(db: Database, sessionId: string, quotationId: string, input: Decision) {
  const now = Date.now()
  const decisionId = crypto.randomUUID()
  const binding = db.$client
  const [decided] = await binding.batch([
    binding.prepare(`
      INSERT INTO quotation_decisions (id, revision_id, decision, reason, decided_by, decided_at)
      SELECT ?, revision.id, ?, ?, users.id, ?
      FROM quotation_revisions AS revision
      JOIN quotations ON quotations.id = revision.quotation_id
      JOIN customers ON customers.id = quotations.customer_id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE quotations.id = ? AND revision.revision = ? AND revision.expires_at > ?
        AND revision.cancelled_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM quotation_revisions WHERE quotation_id = quotations.id AND revision > ?)
        AND NOT EXISTS (SELECT 1 FROM quotation_decisions WHERE revision_id = revision.id)
        AND users.role IN ('ceo', 'manager')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND (? = 'reject' OR (
          customers.archived_at IS NULL AND (quotations.type = 'import' OR EXISTS (
            SELECT 1 FROM vehicles
            WHERE vehicles.id = revision.vehicle_id AND vehicles.availability_restriction IS NOT 'archived'
              AND NOT EXISTS (
                SELECT 1 FROM vehicle_imports
                WHERE vehicle_id = vehicles.id AND type = 'customer_specific' AND released_at IS NULL
              )
              AND (users.role = 'ceo' OR revision.quoted_price_minor = (
                SELECT amount_minor FROM vehicle_approved_prices WHERE vehicle_id = vehicles.id
                ORDER BY vehicle_version DESC LIMIT 1
              ))
          ))
        ))
    `).bind(decisionId, input.decision, input.reason, now, sessionId, quotationId, input.revision, now,
      input.revision, now, now, input.decision),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason, resulting_version)
      SELECT id, 'quotation', ?, ?, decided_by, decided_at, reason, ?
      FROM quotation_decisions WHERE id = ?
    `).bind(quotationId, input.decision === 'approve' ? 'approve_revision' : 'reject_revision', input.revision, decisionId),
  ])

  return decided.meta.changes === 1
    ? { id: quotationId, revision: input.revision, decision: input.decision, decidedAt: now }
    : null
}
