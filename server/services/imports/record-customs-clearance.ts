import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { recordCustomsClearanceSchema } from '../../../shared/validation/vehicle-import'

type Database = ReturnType<typeof drizzle>
type Clearance = z.output<typeof recordCustomsClearanceSchema>

export async function recordCustomsClearance(db: Database, sessionId: string, importId: string, input: Clearance) {
  const clearedAt = Date.parse(`${input.clearanceDate}T00:00:00+05:30`)
  const now = Date.now()
  if (!Number.isFinite(clearedAt) || clearedAt > now) return null

  const binding = db.$client
  const eventId = crypto.randomUUID()
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, reason, previous_version, resulting_version
      )
      SELECT ?, 'import', vehicle_imports.id, 'record_customs_clearance', users.id, ?, ?, vehicle_imports.version, vehicle_imports.version + 1
      FROM vehicle_imports
      JOIN import_shipments ON import_shipments.import_id = vehicle_imports.id
      JOIN vehicles ON vehicles.id = vehicle_imports.vehicle_id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicle_imports.id = ?
        AND vehicle_imports.status = 'purchased' AND vehicle_imports.version = ? AND vehicle_imports.held_at IS NULL
        AND vehicle_imports.cancelled_at IS NULL
        AND import_shipments.arrived_in_sri_lanka_at <= ? AND vehicles.customs_cleared_at IS NULL
        AND (vehicles.branch_arrived_at IS NULL OR vehicles.branch_arrived_at >= ?)
        AND users.role IN ('ceo', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(eventId, now, input.notes ?? null, sessionId, importId, input.version, clearedAt, clearedAt, now, now),
    binding.prepare(`
      UPDATE vehicles SET customs_cleared_at = ?, version = version + 1
      WHERE id = (
        SELECT vehicle_imports.vehicle_id FROM vehicle_imports
        JOIN business_audit_events ON business_audit_events.entity_id = vehicle_imports.id
        WHERE business_audit_events.id = ?
      )
    `).bind(clearedAt, eventId),
    binding.prepare(`
      UPDATE vehicle_imports SET version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(eventId),
  ])

  return recorded.meta.changes === 1
    ? { id: importId, customsClearedAt: clearedAt, version: input.version + 1 }
    : null
}
