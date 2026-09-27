import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './users'

export const userInvitations = sqliteTable('user_invitations', {
  id: text('id').primaryKey().notNull(),
  userId: text('user_id').notNull().references(() => users.id),
  tokenDigest: text('token_digest').notNull(),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
  consumedAt: integer('consumed_at'),
  redemptionId: text('redemption_id'),
  revokedAt: integer('revoked_at'),
}, table => [
  uniqueIndex('user_invitations_token_digest_unique').on(table.tokenDigest),
  uniqueIndex('user_invitations_redemption_unique').on(table.redemptionId),
  check('user_invitations_expiry_after_creation', sql`${table.expiresAt} > ${table.createdAt}`),
])
