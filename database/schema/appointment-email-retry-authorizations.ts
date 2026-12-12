import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { appointmentEmailAttempts } from './appointment-email-attempts'
import { users } from './users'

export const appointmentEmailRetryAuthorizations = sqliteTable('appointment_email_retry_authorizations', {
  id: text('id').primaryKey().notNull(),
  attemptId: text('attempt_id').notNull().references(() => appointmentEmailAttempts.id),
  authorizedBy: text('authorized_by').notNull().references(() => users.id),
  authorizedAt: integer('authorized_at').notNull(),
  reason: text('reason').notNull(),
  providerEvidenceReference: text('provider_evidence_reference').notNull(),
}, table => [
  uniqueIndex('appointment_email_retry_authorizations_attempt_unique').on(table.attemptId),
  check('appointment_email_retry_authorizations_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
  check('appointment_email_retry_authorizations_evidence_valid', sql`length(trim(${table.providerEvidenceReference})) BETWEEN 1 AND 200`),
])
