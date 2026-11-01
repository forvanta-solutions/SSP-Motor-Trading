import type { drizzle } from 'drizzle-orm/d1'

const reminderWindowMs = 24 * 60 * 60 * 1000
type Database = ReturnType<typeof drizzle>

export async function queueExpiryReminders(db: Database, now = Date.now()) {
  const result = await db.$client.prepare(`
    INSERT INTO reservation_expiry_reminders (reservation_id, expires_at, queued_at)
    SELECT reservations.id, reservations.expires_at, ?
    FROM reservations
    JOIN vehicle_allocations ON vehicle_allocations.vehicle_id = reservations.vehicle_id
      AND vehicle_allocations.owner_type = 'reservation' AND vehicle_allocations.owner_id = reservations.id
    WHERE reservations.status = 'active'
      AND reservations.expires_at > ? AND reservations.expires_at <= ?
    ON CONFLICT (reservation_id, expires_at) DO NOTHING
  `).bind(now, now, now + reminderWindowMs).run()

  return result.meta.changes
}
