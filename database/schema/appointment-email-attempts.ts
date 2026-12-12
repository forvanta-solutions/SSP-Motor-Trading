import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { appointmentDecisions } from './appointment-decisions'
import { users } from './users'

export const appointmentEmailAttempts = sqliteTable('appointment_email_attempts', {
  id: text('id').primaryKey().notNull(),
  decisionId: text('decision_id').notNull().references(() => appointmentDecisions.id),
  attemptNumber: integer('attempt_number').notNull(),
  requestedBy: text('requested_by').notNull().references(() => users.id),
  requestedAt: integer('requested_at').notNull(),
  status: text('status', { enum: ['claimed', 'accepted', 'uncertain'] }).notNull(),
  providerMessageId: text('provider_message_id'),
  resolvedAt: integer('resolved_at'),
}, table => [
  uniqueIndex('appointment_email_attempts_decision_number_unique').on(table.decisionId, table.attemptNumber),
  check('appointment_email_attempts_number_valid', sql`${table.attemptNumber} >= 1`),
  check('appointment_email_attempts_status_valid', sql`${table.status} IN ('claimed', 'accepted', 'uncertain')`),
  check('appointment_email_attempts_acceptance_valid', sql`
    (${table.status} = 'accepted' AND COALESCE(length(trim(${table.providerMessageId})), 0) > 0 AND ${table.resolvedAt} IS NOT NULL)
    OR (${table.status} = 'claimed' AND ${table.providerMessageId} IS NULL AND ${table.resolvedAt} IS NULL)
    OR (${table.status} = 'uncertain' AND ${table.providerMessageId} IS NULL AND ${table.resolvedAt} IS NOT NULL)
  `),
])
