import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { createQuotationDraftSchema } from '../../../shared/validation/quotation'

type Database = ReturnType<typeof drizzle>
type QuotationDraft = z.output<ReturnType<typeof createQuotationDraftSchema>>

export async function createQuotationRevision(
  db: Database,
  sessionId: string,
  quotationId: string,
  previousRevision: number,
  input: QuotationDraft,
) {
  const now = Date.now()
  const revisionId = crypto.randomUUID()
  const vehicleId = input.type === 'local' ? input.vehicleId : null
  const requirements = input.type === 'import' ? input.vehicleRequirements : null
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO quotation_revisions (
        id, quotation_id, revision, vehicle_id, vehicle_requirements, price_basis, quoted_price_minor, advance_minor,
        down_payment_minor, down_payment_timing, final_settlement_source, expires_at, warranty, delivery_estimate,
        terms, created_by, created_at
      )
      SELECT ?, quotations.id, prior.revision + 1, prior.vehicle_id, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, users.id, ?
      FROM quotation_revisions AS prior
      JOIN quotations ON quotations.id = prior.quotation_id
      JOIN customers ON customers.id = quotations.customer_id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE quotations.id = ? AND prior.revision = ? AND quotations.type = ?
        AND quotations.customer_id = ? AND customers.archived_at IS NULL AND prior.vehicle_id IS ?
        AND ? > ?
        AND NOT EXISTS (SELECT 1 FROM quotation_revisions WHERE quotation_id = quotations.id AND revision > prior.revision)
        AND users.role IN ('ceo', 'manager', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND (quotations.type = 'import' OR EXISTS (
          SELECT 1 FROM vehicles WHERE id = prior.vehicle_id AND availability_restriction IS NOT 'archived'
            AND NOT EXISTS (
              SELECT 1 FROM vehicle_imports
              WHERE vehicle_id = vehicles.id AND type = 'customer_specific' AND released_at IS NULL
            )
        ))
    `).bind(revisionId, requirements, input.priceBasis, input.quotedPriceMinor, input.advanceMinor,
      input.downPaymentMinor, input.downPaymentTiming, input.finalSettlementSource, input.expiresAt,
      input.warranty ?? null, input.deliveryEstimate ?? null, input.terms ?? null, now, sessionId, quotationId,
      previousRevision, input.type, input.customerId, vehicleId, input.expiresAt, now, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, previous_version, resulting_version
      )
      SELECT ?, 'quotation', quotation_id, 'create_revision', created_by, created_at, revision - 1, revision
      FROM quotation_revisions WHERE id = ?
    `).bind(crypto.randomUUID(), revisionId),
  ])

  return created.meta.changes === 1 ? { id: quotationId, revision: previousRevision + 1 } : null
}
