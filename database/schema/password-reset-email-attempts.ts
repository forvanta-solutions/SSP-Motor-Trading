import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { users } from './users'

// Historic rows predate account-linked retry control. Never expose userId through the technical API.
export const passwordResetEmailAttempts = sqliteTable('password_reset_email_attempts', {
  id: text('id').primaryKey().notNull(),
  userId: text('user_id').references(() => users.id),
  requestedAt: integer('requested_at').notNull(),
  status: text('status', { enum: ['claimed', 'accepted', 'uncertain'] }).notNull(),
  providerMessageId: text('provider_message_id'),
  resolvedAt: integer('resolved_at'),
}, table => [
  check('password_reset_email_attempts_status_valid', sql`${table.status} IN ('claimed', 'accepted', 'uncertain')`),
  check('password_reset_email_attempts_resolution_valid', sql`
    (${table.status} = 'claimed' AND ${table.providerMessageId} IS NULL AND ${table.resolvedAt} IS NULL)
    OR (${table.status} = 'accepted' AND length(trim(${table.providerMessageId})) > 0 AND ${table.resolvedAt} IS NOT NULL)
    OR (${table.status} = 'uncertain' AND ${table.providerMessageId} IS NULL AND ${table.resolvedAt} IS NOT NULL)
  `),
])
