import type { drizzle } from 'drizzle-orm/d1'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>

interface ReservationInput {
  customerId: string
  vehicleId: string
  expiresAt: number
  notes?: string | null
}

export async function createReservation(db: Database, sessionId: string, input: ReservationInput) {
  if (!Number.isSafeInteger(input.expiresAt) || input.expiresAt <= Date.now()) return null

  const reference = await allocateReference(db, 'RES')
  const id = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client

  // Later statements run only when this request created its reservation row.
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO reservations (id, reference, customer_id, vehicle_id, created_by, created_at, expires_at, notes)
      SELECT ?, ?, customers.id, vehicles.id, users.id, ?, ?, ?
      FROM vehicles
      JOIN customers ON customers.id = ? AND customers.archived_at IS NULL
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicles.id = ? AND vehicles.availability_restriction IS NULL
        AND ? > ?
        AND users.role IN ('ceo', 'manager', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND EXISTS (SELECT 1 FROM vehicle_approved_prices WHERE vehicle_id = vehicles.id)
        AND NOT EXISTS (SELECT 1 FROM vehicle_allocations WHERE vehicle_id = vehicles.id)
    `).bind(id, reference, now, input.expiresAt, input.notes ?? null,
      input.customerId, sessionId, input.vehicleId, input.expiresAt, now, now, now),
    binding.prepare(`
      INSERT INTO vehicle_allocations (vehicle_id, owner_type, owner_id, acquired_at)
      SELECT vehicle_id, 'reservation', id, created_at FROM reservations WHERE id = ?
    `).bind(id),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'reservation', id, 'create', created_by, created_at FROM reservations WHERE id = ?
    `).bind(crypto.randomUUID(), id),
  ])

  return created.meta.changes === 1 ? { id, reference } : null
}
