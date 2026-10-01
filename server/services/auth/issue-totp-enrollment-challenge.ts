import { and, eq, inArray, isNotNull, isNull, notExists, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { totpEnrollmentChallenges } from '../../../database/schema/totp-enrollment-challenges'
import { userTotp } from '../../../database/schema/user-totp'
import { users } from '../../../database/schema/users'
import { digestOpaqueToken, generateOpaqueToken } from './opaque-token'
import { verifyLoginCredentials } from './verify-login'

type Database = ReturnType<typeof drizzle>
const enrollmentChallengeLifetimeMs = 5 * 60 * 1000

/** The calling endpoint must rate-limit before invoking password verification. */
export async function issueTotpEnrollmentChallenge(
  db: Database,
  username: string,
  password: string,
) {
  const account = await verifyLoginCredentials(db, username, password)

  if (!account?.requiresTotp) {
    return null
  }

  const token = generateOpaqueToken()
  const tokenDigest = await digestOpaqueToken(token)
  const createdAt = Date.now()
  const expiresAt = createdAt + enrollmentChallengeLifetimeMs

  const confirmedEnrollment = db.select({ userId: userTotp.userId })
    .from(userTotp)
    .where(and(eq(userTotp.userId, account.userId), isNotNull(userTotp.confirmedAt)))

  const eligibleAccount = db.select({
    userId: users.id,
    tokenDigest: sql<string>`${tokenDigest}`.as('token_digest'),
    createdAt: sql<number>`${createdAt}`.as('created_at'),
    expiresAt: sql<number>`${expiresAt}`.as('expires_at'),
  }).from(users).where(and(
    eq(users.id, account.userId),
    eq(users.passwordHash, account.passwordHash),
    inArray(users.role, ['admin', 'ceo']),
    isNotNull(users.activatedAt),
    isNull(users.disabledAt),
    notExists(confirmedEnrollment),
  ))

  const issued = await db.insert(totpEnrollmentChallenges)
    .select(eligibleAccount)
    .onConflictDoUpdate({
      target: totpEnrollmentChallenges.userId,
      set: { tokenDigest, createdAt, expiresAt },
    })
    .returning({ userId: totpEnrollmentChallenges.userId })

  return issued.length === 1 ? { token, expiresAt } : null
}
