import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function cancelReservation(db: Database, sessionId: string, reservationId: string, reason: string) {
  const auditId = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'reservation', reservations.id, 'cancel', users.id, ?, ?
      FROM reservations
      JOIN vehicle_allocations ON vehicle_allocations.vehicle_id = reservations.vehicle_id
        AND vehicle_allocations.owner_type = 'reservation' AND vehicle_allocations.owner_id = reservations.id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE reservations.id = ? AND reservations.status = 'active' AND reservations.expires_at > ?
        AND users.role IN ('ceo', 'manager')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(auditId, now, reason, sessionId, reservationId, now, now, now),
    binding.prepare(`
      UPDATE reservations SET status = 'cancelled'
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(auditId),
    binding.prepare(`
      DELETE FROM vehicle_allocations
      WHERE owner_type = 'reservation' AND (vehicle_id, owner_id) IN (
        SELECT reservations.vehicle_id, reservations.id FROM reservations
        JOIN business_audit_events ON business_audit_events.entity_id = reservations.id
        WHERE business_audit_events.id = ?
      )
    `).bind(auditId),
  ])

  return recorded.meta.changes === 1
}
