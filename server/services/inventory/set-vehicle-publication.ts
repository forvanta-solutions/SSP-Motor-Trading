import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function setVehiclePublication(
  db: Database,
  sessionId: string,
  vehicleId: string,
  version: number,
  action: 'publish' | 'unpublish',
) {
  const auditId = crypto.randomUUID()
  const now = Date.now()
  const publishedAt = action === 'publish' ? now : null
  const binding = db.$client

  // The public catalogue must also check customer allocations once that model exists.
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, previous_version, resulting_version)
      SELECT ?, 'vehicle', vehicles.id, ?, users.id, ?, vehicles.version, vehicles.version + 1
      FROM vehicles
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicles.id = ? AND vehicles.version = ?
        AND users.role IN ('ceo', 'staff')
        AND (users.role = 'staff' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND (
          (? = 'publish' AND vehicles.published_at IS NULL
            AND vehicles.availability_restriction IS NULL AND EXISTS (
            SELECT 1 FROM vehicle_approved_prices WHERE vehicle_id = vehicles.id
          ))
          OR (? = 'unpublish' AND vehicles.published_at IS NOT NULL)
        )
    `).bind(auditId, action, now, sessionId, vehicleId, version, now, now, action, action),
    binding.prepare(`
      UPDATE vehicles SET published_at = ?, version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(publishedAt, auditId),
  ])

  return recorded.meta.changes === 1 ? { publishedAt, version: version + 1 } : null
}
