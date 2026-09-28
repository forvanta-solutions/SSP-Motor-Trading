import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { userTotp } from '../../../database/schema/user-totp'
import { users } from '../../../database/schema/users'
import { matchTotpStep } from './totp'
import { decryptTotpSecret } from './totp-secret'

type Database = ReturnType<typeof drizzle>

/** The caller must identify the user through a verified enrollment challenge. */
export async function confirmTotpEnrollment(
  db: Database,
  key: CryptoKey,
  userId: string,
  code: string,
  now = Date.now(),
): Promise<boolean> {
  const eligibleUsers = db.select({ id: users.id }).from(users).where(and(
    inArray(users.role, ['admin', 'ceo']),
    isNotNull(users.activatedAt),
    isNull(users.disabledAt),
  ))
  const pendingForUser = and(
    eq(userTotp.userId, userId),
    isNull(userTotp.confirmedAt),
    inArray(userTotp.userId, eligibleUsers),
  )

  const pending = await db.select({ encryptedSecret: userTotp.encryptedSecret })
    .from(userTotp)
    .where(pendingForUser)
    .get()

  if (!pending) {
    return false
  }

  const secret = await decryptTotpSecret(key, userId, pending.encryptedSecret)
  const step = await matchTotpStep(secret, code, now)

  if (step === null) {
    return false
  }

  const confirmed = await db.update(userTotp)
    .set({ confirmedAt: now, lastAcceptedStep: step })
    .where(and(pendingForUser, eq(userTotp.encryptedSecret, pending.encryptedSecret)))
    .returning({ userId: userTotp.userId })

  return confirmed.length === 1
}
