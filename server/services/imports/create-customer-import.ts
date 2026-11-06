import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { createCustomerImportSchema } from '../../../shared/validation/vehicle-import'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type DraftInput = z.output<typeof createCustomerImportSchema>

export async function createCustomerImport(db: Database, sessionId: string, input: DraftInput) {
  const reference = await allocateReference(db, 'IMP')
  const id = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO vehicle_imports (id, reference, type, status, vehicle_requirements, created_by, created_at)
      SELECT ?, ?, 'customer_specific', 'draft', ?, users.id, ?
      FROM user_sessions
      JOIN users ON users.id = user_sessions.user_id
      JOIN customers ON customers.id = ? AND customers.archived_at IS NULL
      WHERE user_sessions.id = ?
        AND users.role IN ('ceo', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(id, reference, input.vehicleRequirements, now, input.customerId, sessionId, now, now),
    binding.prepare(`
      INSERT INTO customer_import_terms (
        import_id, customer_id, price_basis, selling_price_minor, advance_minor, down_payment_minor,
        down_payment_timing, final_settlement_source
      )
      SELECT id, ?, ?, ?, ?, ?, ?, ? FROM vehicle_imports WHERE id = ?
    `).bind(input.customerId, input.priceBasis, input.sellingPriceMinor, input.advanceMinor,
      input.downPaymentMinor, input.downPaymentTiming, input.finalSettlementSource, id),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'import', id, 'create', created_by, created_at FROM vehicle_imports WHERE id = ?
    `).bind(crypto.randomUUID(), id),
  ])

  return created.meta.changes === 1 ? { id, reference } : null
}
