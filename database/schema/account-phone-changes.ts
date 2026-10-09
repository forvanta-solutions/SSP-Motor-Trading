import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { users } from './users'

// The account owner is the actor for self-service changes.
export const accountPhoneChanges = sqliteTable('account_phone_changes', {
  id: text('id').primaryKey().notNull(),
  userId: text('user_id').notNull().references(() => users.id),
  previousPhone: text('previous_phone').notNull(),
  newPhone: text('new_phone').notNull(),
  changedAt: integer('changed_at').notNull(),
}, table => [
  index('account_phone_changes_user_time_idx').on(table.userId, table.changedAt),
])
