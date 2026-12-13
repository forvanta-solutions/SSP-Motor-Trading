import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { passwordResetEmailAttempts } from './password-reset-email-attempts'
import { users } from './users'

export const passwordResetEmailRetryAuthorizations = sqliteTable('password_reset_email_retry_authorizations', {
  attemptId: text('attempt_id').primaryKey().notNull().references(() => passwordResetEmailAttempts.id),
  authorizedBy: text('authorized_by').notNull().references(() => users.id),
  authorizedAt: integer('authorized_at').notNull(),
  reason: text('reason').notNull(),
  providerEvidenceReference: text('provider_evidence_reference').notNull(),
  usedAt: integer('used_at'),
}, table => [
  check('password_reset_email_retry_authorizations_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
  check('password_reset_email_retry_authorizations_evidence_valid', sql`length(trim(${table.providerEvidenceReference})) BETWEEN 1 AND 200`),
])
