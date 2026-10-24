import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { customers } from './customers'
import { users } from './users'

export const customerContactNotes = sqliteTable('customer_contact_notes', {
  id: text('id').primaryKey().notNull(),
  customerId: text('customer_id').notNull().references(() => customers.id),
  channel: text('channel').notNull(),
  note: text('note').notNull(),
  contactedAt: integer('contacted_at').notNull(),
  recordedAt: integer('recorded_at').notNull(),
  recordedBy: text('recorded_by').notNull().references(() => users.id),
}, table => [
  index('customer_contact_notes_history_idx').on(table.customerId, table.contactedAt, table.id),
  check('customer_contact_notes_channel_required', sql`length(trim(${table.channel})) > 0`),
  check('customer_contact_notes_note_required', sql`length(trim(${table.note})) > 0`),
  check('customer_contact_notes_dates_valid', sql`
    typeof(${table.contactedAt}) = 'integer' AND typeof(${table.recordedAt}) = 'integer'
  `),
])
