import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { vehiclePriceSchema } from '../../../shared/validation/vehicle-price'

type Database = ReturnType<typeof drizzle>
type PriceInput = z.output<typeof vehiclePriceSchema>

export async function setVehiclePrice(db: Database, sessionId: string, vehicleId: string, input: PriceInput) {
  const priceId = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client

  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO vehicle_approved_prices
        (id, vehicle_id, vehicle_version, amount_minor, approved_by, approved_at, reason)
      SELECT ?, vehicles.id, vehicles.version + 1, ?, users.id, ?, ?
      FROM vehicles
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicles.id = ? AND vehicles.version = ?
        AND users.role = 'ceo' AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.mfa_verified_at IS NOT NULL AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(priceId, input.amount, now, input.reason, sessionId, vehicleId, input.version, now, now),
    binding.prepare(`
      UPDATE vehicles SET version = version + 1
      WHERE id = (SELECT vehicle_id FROM vehicle_approved_prices WHERE id = ?)
    `).bind(priceId),
    binding.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, reason, previous_version, resulting_version)
      SELECT ?, 'vehicle', vehicle_id, 'set_approved_price', approved_by, approved_at, reason,
        vehicle_version - 1, vehicle_version
      FROM vehicle_approved_prices WHERE id = ?
    `).bind(crypto.randomUUID(), priceId),
  ])

  return recorded.meta.changes === 1 ? { priceId, amountMinor: input.amount, version: input.version + 1 } : null
}
