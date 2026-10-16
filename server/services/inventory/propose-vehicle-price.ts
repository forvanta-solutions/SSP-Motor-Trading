import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { vehiclePriceSchema } from '../../../shared/validation/vehicle-price'

type Database = ReturnType<typeof drizzle>
type PriceInput = z.output<typeof vehiclePriceSchema>

export async function proposeVehiclePrice(db: Database, sessionId: string, vehicleId: string, input: PriceInput) {
  const proposalId = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO vehicle_price_proposals
        (id, vehicle_id, vehicle_version, amount_minor, proposed_by, proposed_at, reason)
      SELECT ?, vehicles.id, vehicles.version, ?, users.id, ?, ?
      FROM vehicles
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicles.id = ? AND vehicles.version = ?
        AND users.role IN ('manager', 'ceo')
        AND (users.role = 'manager' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(proposalId, input.amount, now, input.reason, sessionId, vehicleId, input.version, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, reason, previous_version)
      SELECT ?, 'vehicle', vehicle_id, 'propose_price', proposed_by, proposed_at, reason, vehicle_version
      FROM vehicle_price_proposals WHERE id = ?
    `).bind(crypto.randomUUID(), proposalId),
  ])

  return recorded.meta.changes === 1 ? { proposalId, status: 'pending' as const } : null
}
