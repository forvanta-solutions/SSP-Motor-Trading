import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { userInvitations } from './user-invitations'

export const invitationEmailAttempts = sqliteTable('invitation_email_attempts', {
  invitationId: text('invitation_id').primaryKey().notNull().references(() => userInvitations.id),
  requestedAt: integer('requested_at').notNull(),
  status: text('status', { enum: ['claimed', 'accepted', 'uncertain'] }).notNull(),
  resolvedAt: integer('resolved_at'),
}, table => [
  check('invitation_email_attempts_status_valid', sql`${table.status} IN ('claimed', 'accepted', 'uncertain')`),
  check('invitation_email_attempts_resolution_valid', sql`(${table.status} = 'claimed' AND ${table.resolvedAt} IS NULL) OR (${table.status} IN ('accepted', 'uncertain') AND ${table.resolvedAt} IS NOT NULL)`),
])
