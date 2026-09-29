import { and, eq, gt, inArray, isNotNull, isNull } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { totpEnrollmentChallenges } from '../../../database/schema/totp-enrollment-challenges'
import { userTotp } from '../../../database/schema/user-totp'
import { users } from '../../../database/schema/users'
import { digestOpaqueToken } from './opaque-token'
import { matchTotpStep } from './totp'
import { decryptTotpSecret } from './totp-secret'

type Database = ReturnType<typeof drizzle>

/** The caller must rate-limit code attempts before invoking this service. */
export async function confirmTotpEnrollment(
  db: Database,
  key: CryptoKey,
  token: string,
  code: string,
  clock = Date.now,
): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/.test(token) || !/^[0-9]{6}$/.test(code)) {
    return false
  }

  const tokenDigest = await digestOpaqueToken(token)
  const startedAt = clock()
  const eligibleAccounts = (now: number) => db.select({ id: users.id })
    .from(totpEnrollmentChallenges)
    .innerJoin(users, eq(users.id, totpEnrollmentChallenges.userId))
    .where(and(
      eq(totpEnrollmentChallenges.tokenDigest, tokenDigest),
      gt(totpEnrollmentChallenges.expiresAt, now),
      inArray(users.role, ['admin', 'ceo']),
      isNotNull(users.activatedAt),
      isNull(users.disabledAt),
    ))
  const pendingForChallenge = (now: number) => and(
    isNull(userTotp.confirmedAt),
    inArray(userTotp.userId, eligibleAccounts(now)),
  )

  const pending = await db.select({
    userId: userTotp.userId,
    encryptedSecret: userTotp.encryptedSecret,
  }).from(userTotp)
    .where(pendingForChallenge(startedAt))
    .get()

  if (!pending) {
    return false
  }

  const secret = await decryptTotpSecret(key, pending.userId, pending.encryptedSecret)
  const step = await matchTotpStep(secret, code, startedAt)

  if (step === null) {
    return false
  }

  const confirmedAt = clock()
  const confirmed = await db.update(userTotp)
    .set({ confirmedAt, lastAcceptedStep: step })
    .where(and(
      pendingForChallenge(confirmedAt),
      eq(userTotp.userId, pending.userId),
      eq(userTotp.encryptedSecret, pending.encryptedSecret),
    ))
    .returning({ userId: userTotp.userId })

  return confirmed.length === 1
}
