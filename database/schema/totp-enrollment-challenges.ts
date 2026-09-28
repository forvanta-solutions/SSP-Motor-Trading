import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './users'

export const totpEnrollmentChallenges = sqliteTable('totp_enrollment_challenges', {
  userId: text('user_id').primaryKey().notNull().references(() => users.id),
  tokenDigest: text('token_digest').notNull(),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
}, table => [
  uniqueIndex('totp_enrollment_challenges_digest_unique').on(table.tokenDigest),
  check('totp_enrollment_challenges_valid_expiry', sql`${table.expiresAt} > ${table.createdAt}`),
])
