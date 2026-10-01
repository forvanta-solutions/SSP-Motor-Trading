import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './users'

export const passwordResetLifetimeMs = 60 * 60 * 1000

export const passwordResetTokens = sqliteTable('password_reset_tokens', {
  userId: text('user_id').primaryKey().notNull().references(() => users.id),
  tokenDigest: text('token_digest').notNull(),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
  consumedAt: integer('consumed_at'),
  redemptionId: text('redemption_id'),
}, table => [
  uniqueIndex('password_reset_tokens_digest_unique').on(table.tokenDigest),
  uniqueIndex('password_reset_tokens_redemption_unique').on(table.redemptionId),
  check(
    'password_reset_tokens_fixed_lifetime',
    sql`${table.expiresAt} - ${table.createdAt} = ${passwordResetLifetimeMs}`.inlineParams(),
  ),
  check(
    'password_reset_tokens_consumption_complete',
    sql`(${table.consumedAt} IS NULL) = (${table.redemptionId} IS NULL)`,
  ),
])
