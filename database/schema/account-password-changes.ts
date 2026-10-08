import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { users } from './users'

// Self-service changes always have the account owner as the actor.
export const accountPasswordChanges = sqliteTable('account_password_changes', {
  id: text('id').primaryKey().notNull(),
  userId: text('user_id').notNull().references(() => users.id),
  changedAt: integer('changed_at').notNull(),
}, table => [
  index('account_password_changes_user_time_idx').on(table.userId, table.changedAt),
])
