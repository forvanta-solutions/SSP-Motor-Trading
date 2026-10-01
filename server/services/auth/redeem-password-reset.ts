import { and, eq, gt, inArray, isNotNull, isNull, lte } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { passwordResetTokens } from '../../../database/schema/password-reset-tokens'
import { totpEnrollmentChallenges } from '../../../database/schema/totp-enrollment-challenges'
import { userSessions } from '../../../database/schema/user-sessions'
import { users } from '../../../database/schema/users'
import { digestOpaqueToken } from './opaque-token'
import { hashPassword } from './password'

type Database = ReturnType<typeof drizzle>

/** The caller must validate the new password and rate-limit reset attempts. */
export async function redeemPasswordReset(
  db: Database,
  token: string,
  password: string,
): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/.test(token)) {
    return false
  }

  const tokenDigest = await digestOpaqueToken(token)
  const passwordHash = await hashPassword(password)
  const redemptionId = crypto.randomUUID()
  const now = Date.now()
  const activeAccounts = db.select({ id: users.id }).from(users).where(and(
    isNotNull(users.activatedAt),
    isNotNull(users.passwordHash),
    isNull(users.disabledAt),
  ))
  const claim = db.update(passwordResetTokens)
    .set({ consumedAt: now, redemptionId })
    .where(and(
      eq(passwordResetTokens.tokenDigest, tokenDigest),
      lte(passwordResetTokens.createdAt, now),
      gt(passwordResetTokens.expiresAt, now),
      isNull(passwordResetTokens.consumedAt),
      inArray(passwordResetTokens.userId, activeAccounts),
    ))

  const claimedAccount = db.select({ id: passwordResetTokens.userId })
    .from(passwordResetTokens)
    .where(eq(passwordResetTokens.redemptionId, redemptionId))

  const updatePassword = db.update(users)
    .set({ passwordHash })
    .where(inArray(users.id, claimedAccount))
    .returning({ id: users.id })

  const revokeSessions = db.update(userSessions)
    .set({ revokedAt: now })
    .where(and(inArray(userSessions.userId, claimedAccount), isNull(userSessions.revokedAt)))

  const clearEnrollmentChallenges = db.delete(totpEnrollmentChallenges)
    .where(inArray(totpEnrollmentChallenges.userId, claimedAccount))

  const [, updated] = await db.batch([
    claim,
    updatePassword,
    revokeSessions,
    clearEnrollmentChallenges,
  ])

  return updated.length === 1
}
