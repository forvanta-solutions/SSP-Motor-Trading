import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { users } from './users'

export const userRecoveryCodes = sqliteTable('user_recovery_codes', {
  codeDigest: text('code_digest').primaryKey().notNull(),
  userId: text('user_id').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
  consumedAt: integer('consumed_at'),
}, table => [
  index('user_recovery_codes_user_id_idx').on(table.userId),
])
