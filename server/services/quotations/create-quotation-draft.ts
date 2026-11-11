import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { createQuotationDraftSchema } from '../../../shared/validation/quotation'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type QuotationDraft = z.output<ReturnType<typeof createQuotationDraftSchema>>

export async function createQuotationDraft(db: Database, sessionId: string, input: QuotationDraft) {
  const reference = await allocateReference(db, 'QUO')
  const id = crypto.randomUUID()
  const now = Date.now()
  const vehicleId = input.type === 'local' ? input.vehicleId : null
  const vehicleRequirements = input.type === 'import' ? input.vehicleRequirements : null
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO quotations (id, reference, customer_id, type, created_by, created_at)
      SELECT ?, ?, customers.id, ?, users.id, ?
      FROM customers
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE customers.id = ? AND customers.archived_at IS NULL AND ? > ?
        AND users.role IN ('ceo', 'manager', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND (? = 'import' OR EXISTS (
          SELECT 1 FROM vehicles WHERE id = ? AND availability_restriction IS NOT 'archived'
            AND NOT EXISTS (
              SELECT 1 FROM vehicle_imports
              WHERE vehicle_id = vehicles.id AND type = 'customer_specific' AND released_at IS NULL
            )
        ))
    `).bind(id, reference, input.type, now, sessionId, input.customerId, input.expiresAt, now,
      now, now, input.type, vehicleId),
    binding.prepare(`
      INSERT INTO quotation_revisions (
        id, quotation_id, revision, vehicle_id, vehicle_requirements, price_basis, quoted_price_minor, advance_minor,
        down_payment_minor, down_payment_timing, final_settlement_source, expires_at, warranty, delivery_estimate,
        terms, created_by, created_at
      )
      SELECT ?, id, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, created_by, created_at FROM quotations WHERE id = ?
    `).bind(crypto.randomUUID(), vehicleId, vehicleRequirements, input.priceBasis, input.quotedPriceMinor,
      input.advanceMinor, input.downPaymentMinor, input.downPaymentTiming, input.finalSettlementSource, input.expiresAt,
      input.warranty ?? null, input.deliveryEstimate ?? null, input.terms ?? null, id),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT ?, 'quotation', id, 'create', created_by, created_at, 1 FROM quotations WHERE id = ?
    `).bind(crypto.randomUUID(), id),
  ])

  return created.meta.changes === 1 ? { id, reference, revision: 1 } : null
}
