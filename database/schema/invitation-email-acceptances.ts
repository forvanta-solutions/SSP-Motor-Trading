import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { userInvitations } from './user-invitations'

export const invitationEmailAcceptances = sqliteTable('invitation_email_acceptances', {
  invitationId: text('invitation_id').primaryKey().notNull()
    .references(() => userInvitations.id),
  providerMessageId: text('provider_message_id').notNull(),
  acceptedAt: integer('accepted_at').notNull(),
}, table => [
  check(
    'invitation_email_acceptances_message_id_required',
    sql`length(trim(${table.providerMessageId})) > 0`,
  ),
])
