import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { recordCompanyStockPurchaseSchema } from '../../../shared/validation/vehicle-import'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type Purchase = z.output<typeof recordCompanyStockPurchaseSchema>

export async function recordCompanyStockPurchase(db: Database, sessionId: string, importId: string, input: Purchase) {
  const purchasedAt = Date.parse(`${input.purchaseDate}T00:00:00+05:30`)
  if (!Number.isFinite(purchasedAt) || purchasedAt > Date.now()) return null

  const vehicleId = crypto.randomUUID()
  const vehicleReference = await allocateReference(db, 'VEH')
  const now = Date.now()
  const binding = db.$client
  const { vehicle } = input

  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO vehicles (
        id, reference, branch_id, make, model, grade, chassis, manufacture_year, availability_restriction
      )
      SELECT ?, ?, branches.id, ?, ?, ?, ?, ?, 'unavailable'
      FROM vehicle_imports
      JOIN branches ON branches.id = ?
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicle_imports.id = ? AND vehicle_imports.type = 'company_stock'
        AND vehicle_imports.status = 'confirmed' AND vehicle_imports.version = ?
        AND users.role IN ('ceo', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(vehicleId, vehicleReference, vehicle.make, vehicle.model, vehicle.grade ?? null,
      vehicle.chassis ?? null, vehicle.manufactureYear ?? null, vehicle.branchId, sessionId,
      importId, input.version, now, now),
    binding.prepare(`
      UPDATE vehicle_imports
      SET vehicle_id = ?, purchased_at = ?, status = 'purchased', version = version + 1
      WHERE id = ? AND EXISTS (SELECT 1 FROM vehicles WHERE id = ?)
    `).bind(vehicleId, purchasedAt, importId, vehicleId),
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, previous_version, resulting_version
      )
      SELECT ?, 'import', vehicle_imports.id, 'record_purchase', user_sessions.user_id, ?, ?, vehicle_imports.version
      FROM vehicle_imports JOIN user_sessions ON user_sessions.id = ?
      WHERE vehicle_imports.id = ? AND vehicle_imports.vehicle_id = ?
    `).bind(crypto.randomUUID(), now, input.version, sessionId, importId, vehicleId),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'vehicle', vehicles.id, 'register', user_sessions.user_id, ?
      FROM vehicles JOIN user_sessions ON user_sessions.id = ? WHERE vehicles.id = ?
    `).bind(crypto.randomUUID(), now, sessionId, vehicleId),
  ])

  return created.meta.changes === 1
    ? { id: importId, status: 'purchased' as const, version: input.version + 1, vehicleId, vehicleReference }
    : null
}
