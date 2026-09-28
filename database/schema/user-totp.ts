import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { users } from './users'

export const userTotp = sqliteTable('user_totp', {
  userId: text('user_id').primaryKey().notNull().references(() => users.id),
  encryptedSecret: text('encrypted_secret').notNull(),
  confirmedAt: integer('confirmed_at'),
  lastAcceptedStep: integer('last_accepted_step'),
}, table => [
  check(
    'user_totp_confirmation_complete',
    sql`(${table.confirmedAt} IS NULL) = (${table.lastAcceptedStep} IS NULL)`,
  ),
])
