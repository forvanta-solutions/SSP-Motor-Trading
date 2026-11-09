import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { revokeImportTrackingSchema } from '../../../shared/validation/vehicle-import'

type Database = ReturnType<typeof drizzle>
type Revocation = z.output<typeof revokeImportTrackingSchema>

export async function revokeImportTracking(db: Database, sessionId: string, importId: string, input: Revocation) {
  const now = Date.now()
  const eventId = crypto.randomUUID()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, reason, previous_version, resulting_version
      )
      SELECT ?, 'import', vehicle_imports.id, 'revoke_tracking', users.id, ?, ?, vehicle_imports.version, vehicle_imports.version + 1
      FROM vehicle_imports
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicle_imports.id = ? AND vehicle_imports.version = ?
        AND vehicle_imports.type = 'customer_specific' AND vehicle_imports.status IN ('confirmed', 'purchased')
        AND vehicle_imports.cancelled_at IS NULL AND vehicle_imports.released_at IS NULL
        AND vehicle_imports.tracking_revoked_at IS NULL
        AND users.role = 'ceo' AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.mfa_verified_at IS NOT NULL AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(eventId, now, input.reason, sessionId, importId, input.version, now, now),
    binding.prepare(`
      UPDATE vehicle_imports SET tracking_revoked_at = ?, version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(now, eventId),
  ])

  return recorded.meta.changes === 1 ? { id: importId, trackingRevokedAt: now, version: input.version + 1 } : null
}
