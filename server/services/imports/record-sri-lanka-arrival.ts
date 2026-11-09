import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { recordSriLankaArrivalSchema } from '../../../shared/validation/vehicle-import'

type Database = ReturnType<typeof drizzle>
type Arrival = z.output<typeof recordSriLankaArrivalSchema>

export async function recordSriLankaArrival(db: Database, sessionId: string, importId: string, input: Arrival) {
  const arrivedAt = Date.parse(`${input.arrivalDate}T00:00:00+05:30`)
  const now = Date.now()
  if (!Number.isFinite(arrivedAt) || arrivedAt > now) return null

  const binding = db.$client
  const eventId = crypto.randomUUID()
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, reason, previous_version, resulting_version
      )
      SELECT ?, 'import', vehicle_imports.id, 'record_sri_lanka_arrival', users.id, ?, ?, vehicle_imports.version, vehicle_imports.version + 1
      FROM vehicle_imports
      JOIN import_shipments ON import_shipments.import_id = vehicle_imports.id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicle_imports.id = ?
        AND vehicle_imports.status = 'purchased' AND vehicle_imports.version = ? AND vehicle_imports.held_at IS NULL
        AND vehicle_imports.cancelled_at IS NULL
        AND import_shipments.shipped_at <= ? AND import_shipments.arrived_in_sri_lanka_at IS NULL
        AND users.role IN ('ceo', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(eventId, now, input.notes ?? null, sessionId, importId, input.version, arrivedAt, now, now),
    binding.prepare(`
      UPDATE import_shipments SET arrived_in_sri_lanka_at = ?
      WHERE import_id = ? AND EXISTS (SELECT 1 FROM business_audit_events WHERE id = ?)
    `).bind(arrivedAt, importId, eventId),
    binding.prepare(`
      UPDATE vehicle_imports SET version = version + 1
      WHERE id = ? AND EXISTS (SELECT 1 FROM business_audit_events WHERE id = ?)
    `).bind(importId, eventId),
  ])

  return recorded.meta.changes === 1
    ? { id: importId, arrivedInSriLankaAt: arrivedAt, version: input.version + 1 }
    : null
}
