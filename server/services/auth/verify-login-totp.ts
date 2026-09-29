import { and, eq, inArray, isNotNull, isNull, lt } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { userTotp } from '../../../database/schema/user-totp'
import { users } from '../../../database/schema/users'
import { matchTotpStep } from './totp'
import { decryptTotpSecret } from './totp-secret'

type Database = ReturnType<typeof drizzle>

/** The caller must supply an account from a verified password step and rate-limit attempts. */
export async function verifyLoginTotp(
  db: Database,
  key: CryptoKey,
  userId: string,
  code: string,
  now = Date.now(),
): Promise<boolean> {
  if (!/^[0-9]{6}$/.test(code)) {
    return false
  }

  const eligibleUser = db.select({ id: users.id }).from(users).where(and(
    eq(users.id, userId),
    inArray(users.role, ['admin', 'ceo']),
    isNotNull(users.activatedAt),
    isNull(users.disabledAt),
  ))
  const confirmedEnrollment = and(
    eq(userTotp.userId, userId),
    isNotNull(userTotp.confirmedAt),
    inArray(userTotp.userId, eligibleUser),
  )
  const enrollment = await db.select({ encryptedSecret: userTotp.encryptedSecret })
    .from(userTotp)
    .where(confirmedEnrollment)
    .get()

  if (!enrollment) {
    return false
  }

  const secret = await decryptTotpSecret(key, userId, enrollment.encryptedSecret)
  const step = await matchTotpStep(secret, code, now)

  if (step === null) {
    return false
  }

  const accepted = await db.update(userTotp)
    .set({ lastAcceptedStep: step })
    .where(and(
      confirmedEnrollment,
      eq(userTotp.encryptedSecret, enrollment.encryptedSecret),
      lt(userTotp.lastAcceptedStep, step),
    ))
    .returning({ userId: userTotp.userId })

  return accepted.length === 1
}
