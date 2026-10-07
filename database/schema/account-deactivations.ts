import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { users } from './users'

export const accountDeactivations = sqliteTable('account_deactivations', {
  id: text('id').primaryKey().notNull(),
  userId: text('user_id').notNull().references(() => users.id),
  actorId: text('actor_id').notNull().references(() => users.id),
  reason: text('reason').notNull(),
  deactivatedAt: integer('deactivated_at').notNull(),
}, table => [
  check('account_deactivations_reason_required', sql`length(trim(${table.reason})) > 0`),
  index('account_deactivations_user_time_idx').on(table.userId, table.deactivatedAt),
])
