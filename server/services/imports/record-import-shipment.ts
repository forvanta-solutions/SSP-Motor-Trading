import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { recordImportShipmentSchema } from '../../../shared/validation/vehicle-import'

type Database = ReturnType<typeof drizzle>
type Shipment = z.output<typeof recordImportShipmentSchema>

export async function recordImportShipment(db: Database, sessionId: string, importId: string, input: Shipment) {
  const shippedAt = Date.parse(`${input.shipmentDate}T00:00:00+05:30`)
  const now = Date.now()
  if (!Number.isFinite(shippedAt) || shippedAt > now) return null

  const binding = db.$client
  const eventId = crypto.randomUUID()
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, previous_version, resulting_version
      )
      SELECT ?, 'import', vehicle_imports.id, 'record_shipment', users.id, ?, vehicle_imports.version, vehicle_imports.version + 1
      FROM vehicle_imports
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicle_imports.id = ?
        AND vehicle_imports.status = 'purchased' AND vehicle_imports.version = ? AND vehicle_imports.held_at IS NULL
        AND vehicle_imports.cancelled_at IS NULL
        AND vehicle_imports.bill_of_lading_approved_at <= ?
        AND NOT EXISTS (SELECT 1 FROM import_shipments WHERE import_id = vehicle_imports.id)
        AND users.role IN ('ceo', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(eventId, now, sessionId, importId, input.version, shippedAt, now, now),
    binding.prepare(`
      INSERT INTO import_shipments (import_id, method, shipped_at, notes, recorded_by, recorded_at)
      SELECT entity_id, ?, ?, ?, actor_id, occurred_at FROM business_audit_events WHERE id = ?
    `).bind(input.method, shippedAt, input.notes ?? null, eventId),
    binding.prepare(`
      UPDATE vehicle_imports SET version = version + 1
      WHERE id = ? AND EXISTS (SELECT 1 FROM business_audit_events WHERE id = ?)
    `).bind(importId, eventId),
  ])

  return recorded.meta.changes === 1
    ? { id: importId, method: input.method, shippedAt, version: input.version + 1 }
    : null
}
