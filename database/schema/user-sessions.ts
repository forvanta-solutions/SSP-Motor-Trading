import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './users'

export const sessionLifetimeMs = 8 * 60 * 60 * 1000

export const userSessions = sqliteTable('user_sessions', {
  id: text('id').primaryKey().notNull(),
  userId: text('user_id').notNull().references(() => users.id),
  tokenDigest: text('token_digest').notNull(),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
  mfaVerifiedAt: integer('mfa_verified_at'),
  revokedAt: integer('revoked_at'),
}, table => [
  uniqueIndex('user_sessions_token_digest_unique').on(table.tokenDigest),
  index('user_sessions_user_id_idx').on(table.userId),
  check(
    'user_sessions_fixed_lifetime',
    sql`${table.expiresAt} - ${table.createdAt} = ${sessionLifetimeMs}`.inlineParams(),
  ),
])
