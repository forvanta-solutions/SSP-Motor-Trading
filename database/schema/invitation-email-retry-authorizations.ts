import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { invitationEmailAttempts } from './invitation-email-attempts'
import { users } from './users'

export const invitationEmailRetryAuthorizations = sqliteTable('invitation_email_retry_authorizations', {
  invitationId: text('invitation_id').primaryKey().notNull().references(() => invitationEmailAttempts.invitationId),
  authorizedBy: text('authorized_by').notNull().references(() => users.id),
  authorizedAt: integer('authorized_at').notNull(),
  reason: text('reason').notNull(),
  providerEvidenceReference: text('provider_evidence_reference').notNull(),
  usedAt: integer('used_at'),
}, table => [
  check('invitation_email_retry_authorizations_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
  check('invitation_email_retry_authorizations_evidence_valid', sql`length(trim(${table.providerEvidenceReference})) BETWEEN 1 AND 200`),
])
