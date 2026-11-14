import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import { type convertReservationToSaleSchema, saleDraftLifetimeMs } from '../../../shared/validation/sale'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type PaymentPlan = z.output<typeof convertReservationToSaleSchema>

export async function convertReservationToSale(db: Database, sessionId: string, reservationId: string, input: PaymentPlan) {
  const id = crypto.randomUUID()
  const reference = await allocateReference(db, 'SAL')
  const now = Date.now()
  const expiresAt = now + saleDraftLifetimeMs
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO sales (
        id, reference, customer_id, vehicle_id, reservation_id, approved_vehicle_price_id, selling_price_minor,
        down_payment_minor, final_settlement_source, created_by, created_by_role, created_at, expires_at
      )
      SELECT ?, ?, reservations.customer_id, reservations.vehicle_id, reservations.id, price.id, price.amount_minor,
        ?, ?, users.id, users.role, ?, ?
      FROM reservations
      JOIN customers ON customers.id = reservations.customer_id AND customers.archived_at IS NULL
      JOIN vehicles ON vehicles.id = reservations.vehicle_id AND vehicles.availability_restriction IS NULL
      JOIN vehicle_approved_prices AS price ON price.id = (
        SELECT id FROM vehicle_approved_prices WHERE vehicle_id = vehicles.id ORDER BY vehicle_version DESC LIMIT 1
      )
      JOIN vehicle_allocations ON vehicle_allocations.vehicle_id = reservations.vehicle_id
        AND vehicle_allocations.owner_type = 'reservation' AND vehicle_allocations.owner_id = reservations.id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE reservations.id = ? AND reservations.status = 'active' AND reservations.expires_at > ?
        AND price.amount_minor >= ?
        AND (? IS NULL OR price.id = ?)
        AND users.role IN ('ceo', 'manager')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(id, reference, input.downPaymentMinor, input.finalSettlementSource, now, expiresAt,
      sessionId, reservationId, now, input.downPaymentMinor, input.expectedApprovedPriceId ?? null,
      input.expectedApprovedPriceId ?? null, now, now),
    binding.prepare(`
      UPDATE vehicle_allocations SET owner_type = 'sale', owner_id = ?
      WHERE owner_type = 'reservation' AND (vehicle_id, owner_id) IN (
        SELECT vehicle_id, reservation_id FROM sales WHERE id = ?
      )
    `).bind(id, id),
    binding.prepare(`
      UPDATE reservations SET status = 'converted'
      WHERE id = (SELECT reservation_id FROM sales WHERE id = ?)
    `).bind(id),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'sale', id, 'create_from_reservation', created_by, created_at FROM sales WHERE id = ?
    `).bind(crypto.randomUUID(), id),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'reservation', reservation_id, 'convert_to_sale', created_by, created_at FROM sales WHERE id = ?
    `).bind(crypto.randomUUID(), id),
  ])

  return created.meta.changes === 1 ? { id, reference, expiresAt } : null
}
