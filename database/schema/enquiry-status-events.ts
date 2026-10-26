import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { enquiries } from './enquiries'
import { users } from './users'

export const enquiryStatusEvents = sqliteTable('enquiry_status_events', {
  id: text('id').primaryKey().notNull(),
  enquiryId: text('enquiry_id').notNull().references(() => enquiries.id),
  version: integer('version').notNull(),
  status: text('status').notNull(),
  recordedBy: text('recorded_by').notNull().references(() => users.id),
  recordedAt: integer('recorded_at').notNull(),
}, table => [
  uniqueIndex('enquiry_status_events_enquiry_version_unique').on(table.enquiryId, table.version),
  check('enquiry_status_events_status_required', sql`length(trim(${table.status})) > 0`),
  check('enquiry_status_events_version_valid', sql`
    typeof(${table.version}) = 'integer' AND ${table.version} BETWEEN 1 AND 9007199254740991
  `),
])
