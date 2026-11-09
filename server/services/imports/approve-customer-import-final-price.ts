import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { approveCustomerImportFinalPriceSchema } from '../../../shared/validation/vehicle-import'

type Database = ReturnType<typeof drizzle>
type FinalPriceApproval = z.output<typeof approveCustomerImportFinalPriceSchema>

export async function approveCustomerImportFinalPrice(
  db: Database,
  sessionId: string,
  importId: string,
  input: FinalPriceApproval,
) {
  const now = Date.now()
  const eventId = crypto.randomUUID()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, reason, previous_version, resulting_version
      )
      SELECT ?, 'import', vehicle_imports.id, 'approve_final_price', users.id, ?, ?, vehicle_imports.version, vehicle_imports.version + 1
      FROM vehicle_imports
      JOIN customer_import_terms ON customer_import_terms.import_id = vehicle_imports.id
      JOIN customers ON customers.id = customer_import_terms.customer_id
      JOIN vehicles ON vehicles.id = vehicle_imports.vehicle_id
      JOIN vehicle_allocations ON vehicle_allocations.vehicle_id = vehicles.id
        AND vehicle_allocations.owner_type = 'customer-import' AND vehicle_allocations.owner_id = vehicle_imports.id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicle_imports.id = ? AND vehicle_imports.type = 'customer_specific'
        AND vehicle_imports.status = 'purchased' AND vehicle_imports.version = ? AND vehicle_imports.held_at IS NULL
        AND vehicle_imports.cancelled_at IS NULL
        AND customers.archived_at IS NULL
        AND vehicles.customs_cleared_at <= vehicles.branch_arrived_at AND vehicles.branch_arrived_at <= ?
        AND (customer_import_terms.price_basis = 'estimated' OR customer_import_terms.selling_price_minor = ?)
        AND customer_import_terms.advance_minor + customer_import_terms.down_payment_minor <= ?
        AND NOT EXISTS (SELECT 1 FROM customer_import_final_prices WHERE import_id = vehicle_imports.id)
        AND users.role = 'ceo' AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.mfa_verified_at IS NOT NULL AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(eventId, now, input.reason, sessionId, importId, input.version, now, input.amount, input.amount, now, now),
    binding.prepare(`
      INSERT INTO customer_import_final_prices (id, import_id, amount_minor, approved_by, approved_at, reason)
      SELECT id, entity_id, ?, actor_id, occurred_at, reason FROM business_audit_events WHERE id = ?
    `).bind(input.amount, eventId),
    binding.prepare(`
      UPDATE vehicle_imports SET version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(eventId),
  ])

  return recorded.meta.changes === 1 ? { id: importId, amountMinor: input.amount, version: input.version + 1 } : null
}
