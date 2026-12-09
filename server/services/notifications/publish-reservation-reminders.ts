import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function publishReservationReminders(db: Database, now = Date.now()) {
  const result = await db.$client.prepare(`
    INSERT INTO notifications (id, recipient_id, event_type, event_key, record_id, created_at)
    SELECT lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2)
      || '-8' || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
      users.id, 'reservation_expiry_reminder', reminder.reservation_id || ':' || reminder.expires_at,
      reminder.reservation_id, ?
    FROM reservation_expiry_reminders AS reminder
    JOIN reservations ON reservations.id = reminder.reservation_id
      AND reservations.status = 'active' AND reservations.expires_at = reminder.expires_at
    JOIN users ON users.role IN ('ceo', 'manager', 'staff')
      AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
    WHERE reminder.queued_at <= ? AND reservations.expires_at > ?
    ON CONFLICT (recipient_id, event_type, event_key) DO NOTHING
  `).bind(now, now, now).run()
  return result.meta.changes
}
