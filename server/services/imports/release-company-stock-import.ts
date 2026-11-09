import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { releaseCompanyStockImportSchema } from '../../../shared/validation/vehicle-import'

type Database = ReturnType<typeof drizzle>
type Release = z.output<typeof releaseCompanyStockImportSchema>

export async function releaseCompanyStockImport(db: Database, sessionId: string, importId: string, input: Release) {
  const now = Date.now()
  const eventId = crypto.randomUUID()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, reason, previous_version, resulting_version
      )
      SELECT ?, 'import', vehicle_imports.id, 'release_company_stock', users.id, ?, ?, vehicle_imports.version, vehicle_imports.version + 1
      FROM vehicle_imports
      JOIN vehicles ON vehicles.id = vehicle_imports.vehicle_id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicle_imports.id = ? AND vehicle_imports.type = 'company_stock'
        AND vehicle_imports.status = 'purchased' AND vehicle_imports.version = ?
        AND vehicle_imports.released_at IS NULL AND vehicle_imports.held_at IS NULL
        AND vehicle_imports.cancelled_at IS NULL
        AND vehicles.customs_cleared_at <= vehicles.branch_arrived_at AND vehicles.branch_arrived_at <= ?
        AND vehicles.availability_restriction = 'unavailable'
        AND NOT EXISTS (SELECT 1 FROM vehicle_allocations WHERE vehicle_id = vehicles.id)
        AND users.role = 'ceo' AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.mfa_verified_at IS NOT NULL AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(eventId, now, input.reason, sessionId, importId, input.version, now, now, now),
    binding.prepare(`
      UPDATE vehicles SET availability_restriction = NULL, version = version + 1
      WHERE id = (
        SELECT vehicle_imports.vehicle_id FROM vehicle_imports
        JOIN business_audit_events ON business_audit_events.entity_id = vehicle_imports.id
        WHERE business_audit_events.id = ?
      )
    `).bind(eventId),
    binding.prepare(`
      UPDATE vehicle_imports SET released_at = ?, version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(now, eventId),
  ])

  return recorded.meta.changes === 1
    ? { id: importId, releasedAt: now, version: input.version + 1 }
    : null
}
