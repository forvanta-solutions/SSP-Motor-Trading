import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { createDirectSaleDraftSchema } from '../../../shared/validation/sale'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type DirectSale = z.output<typeof createDirectSaleDraftSchema>
const draftLifetimeMs = 24 * 60 * 60 * 1000

export async function createDirectSaleDraft(db: Database, sessionId: string, input: DirectSale) {
  const id = crypto.randomUUID()
  const reference = await allocateReference(db, 'SAL')
  const now = Date.now()
  const expiresAt = now + draftLifetimeMs
  const representativeId = input.representativeId ?? null
  const binding = db.$client

  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO sales (
        id, reference, customer_id, vehicle_id, representative_id, approved_vehicle_price_id,
        selling_price_minor, down_payment_minor, final_settlement_source, created_by, created_by_role, created_at, expires_at
      )
      SELECT ?, ?, customers.id, vehicles.id, ?, price.id, ?, ?, ?, users.id, users.role, ?, ?
      FROM vehicles
      JOIN vehicle_approved_prices AS price ON price.id = (
        SELECT id FROM vehicle_approved_prices WHERE vehicle_id = vehicles.id ORDER BY vehicle_version DESC LIMIT 1
      )
      JOIN customers ON customers.id = ? AND customers.archived_at IS NULL
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicles.id = ? AND vehicles.availability_restriction IS NULL
        AND NOT EXISTS (SELECT 1 FROM vehicle_allocations WHERE vehicle_id = vehicles.id)
        AND users.role IN ('ceo', 'manager')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND (? IS NULL OR EXISTS (
          SELECT 1 FROM users AS representative
          WHERE representative.id = ? AND representative.role = 'representative'
            AND representative.activated_at IS NOT NULL AND representative.disabled_at IS NULL
        ))
    `).bind(id, reference, representativeId, input.sellingPriceMinor, input.downPaymentMinor,
      input.finalSettlementSource, now, expiresAt, input.customerId, sessionId, input.vehicleId,
      now, now, representativeId, representativeId),
    binding.prepare(`
      INSERT INTO vehicle_allocations (vehicle_id, owner_type, owner_id, acquired_at)
      SELECT vehicle_id, 'sale', id, created_at FROM sales WHERE id = ?
    `).bind(id),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'sale', id, 'create_direct_draft', created_by, created_at FROM sales WHERE id = ?
    `).bind(crypto.randomUUID(), id),
  ])

  return created.meta.changes === 1 ? { id, reference, expiresAt } : null
}
