import type { drizzle } from 'drizzle-orm/d1'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>

export async function createLinkedImportSaleDraft(db: Database, sessionId: string, importId: string, expectedVersion: number) {
  const id = crypto.randomUUID()
  const reference = await allocateReference(db, 'SAL')
  const now = Date.now()
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO sales (
        id, reference, customer_id, vehicle_id, import_id, approved_import_price_id, selling_price_minor,
        advance_minor, down_payment_minor, final_settlement_source, created_by, created_by_role, created_at
      )
      SELECT ?, ?, customers.id, vehicles.id, vehicle_imports.id, final_price.id, final_price.amount_minor,
        terms.advance_minor, terms.down_payment_minor, terms.final_settlement_source, users.id, users.role, ?
      FROM vehicle_imports
      JOIN customer_import_terms AS terms ON terms.import_id = vehicle_imports.id
      JOIN customer_import_final_prices AS final_price ON final_price.import_id = vehicle_imports.id
      JOIN customers ON customers.id = terms.customer_id AND customers.archived_at IS NULL
      JOIN vehicles ON vehicles.id = vehicle_imports.vehicle_id
      JOIN vehicle_allocations ON vehicle_allocations.vehicle_id = vehicles.id
        AND vehicle_allocations.owner_type = 'customer-import' AND vehicle_allocations.owner_id = vehicle_imports.id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicle_imports.id = ? AND vehicle_imports.version = ?
        AND vehicle_imports.type = 'customer_specific' AND vehicle_imports.status = 'purchased'
        AND vehicle_imports.held_at IS NULL AND vehicle_imports.cancelled_at IS NULL AND vehicle_imports.released_at IS NULL
        AND vehicles.customs_cleared_at <= vehicles.branch_arrived_at AND vehicles.branch_arrived_at <= ?
        AND terms.down_payment_minor <= final_price.amount_minor - terms.advance_minor
        AND users.role IN ('ceo', 'manager')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(id, reference, now, sessionId, importId, expectedVersion, now, now, now),
    binding.prepare(`
      UPDATE vehicle_allocations SET owner_type = 'sale', owner_id = ?
      WHERE owner_type = 'customer-import' AND (vehicle_id, owner_id) IN (
        SELECT vehicle_id, import_id FROM sales WHERE id = ?
      )
    `).bind(id, id),
    binding.prepare(`
      UPDATE vehicle_imports SET version = version + 1
      WHERE id = (SELECT import_id FROM sales WHERE id = ?)
    `).bind(id),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'sale', id, 'create_from_import', created_by, created_at FROM sales WHERE id = ?
    `).bind(crypto.randomUUID(), id),
  ])

  return created.meta.changes === 1 ? { id, reference, expiresAt: null } : null
}
