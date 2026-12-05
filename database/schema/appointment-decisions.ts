import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { appointmentRequests } from './appointment-requests'
import { users } from './users'

export const appointmentDecisions = sqliteTable('appointment_decisions', {
  id: text('id').primaryKey().notNull(),
  enquiryId: text('enquiry_id').notNull().references(() => appointmentRequests.enquiryId),
  version: integer('version').notNull(),
  decision: text('decision', { enum: ['confirm', 'reject', 'reschedule'] }).notNull(),
  scheduledAt: integer('scheduled_at'),
  reason: text('reason'),
  decidedBy: text('decided_by').notNull().references(() => users.id),
  decidedAt: integer('decided_at').notNull(),
}, table => [
  uniqueIndex('appointment_decisions_enquiry_version_unique').on(table.enquiryId, table.version),
  check('appointment_decisions_version_valid', sql`typeof(${table.version}) = 'integer' AND ${table.version} >= 1`),
  check('appointment_decisions_choice_valid', sql`${table.decision} IN ('confirm', 'reject', 'reschedule')`),
  check('appointment_decisions_schedule_valid', sql`
    (${table.decision} = 'reject' AND ${table.scheduledAt} IS NULL)
    OR (${table.decision} IN ('confirm', 'reschedule') AND typeof(${table.scheduledAt}) = 'integer')
  `),
  check('appointment_decisions_reason_valid', sql`
    ${table.decision} = 'confirm' OR COALESCE(length(trim(${table.reason})), 0) > 0
  `),
])
