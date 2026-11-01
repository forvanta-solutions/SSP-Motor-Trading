import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { reservations } from './reservations'

export const reservationExpiryReminders = sqliteTable('reservation_expiry_reminders', {
  reservationId: text('reservation_id').notNull().references(() => reservations.id),
  expiresAt: integer('expires_at').notNull(),
  queuedAt: integer('queued_at').notNull(),
}, table => [
  primaryKey({ columns: [table.reservationId, table.expiresAt] }),
])
