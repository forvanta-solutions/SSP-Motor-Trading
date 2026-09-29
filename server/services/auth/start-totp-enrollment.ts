import { and, eq, gt, inArray, isNotNull, isNull, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { totpEnrollmentChallenges } from '../../../database/schema/totp-enrollment-challenges'
import { userTotp } from '../../../database/schema/user-totp'
import { users } from '../../../database/schema/users'
import { digestOpaqueToken } from './opaque-token'
import { createTotpSecret, decryptTotpSecret, encryptTotpSecret } from './totp-secret'

type Database = ReturnType<typeof drizzle>
const issuer = 'SSP Motor Trading'
const base32Alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

function encodeBase32(secret: Uint8Array): string {
  let encoded = ''
  let buffer = 0
  let bits = 0

  for (const byte of secret) {
    buffer = (buffer << 8) | byte
    bits += 8

    while (bits >= 5) {
      bits -= 5
      encoded += base32Alphabet.charAt((buffer >> bits) & 31)
    }

    buffer &= (1 << bits) - 1
  }

  if (bits > 0) {
    encoded += base32Alphabet.charAt((buffer << (5 - bits)) & 31)
  }

  return encoded
}

/** The caller must rate-limit and keep the setup details out of logs and caches. */
export async function startTotpEnrollment(
  db: Database,
  key: CryptoKey,
  token: string,
) {
  if (!/^[0-9a-f]{64}$/.test(token)) {
    return null
  }

  const tokenDigest = await digestOpaqueToken(token)
  const eligibleChallenge = () => and(
    eq(totpEnrollmentChallenges.tokenDigest, tokenDigest),
    gt(totpEnrollmentChallenges.expiresAt, Date.now()),
    inArray(users.role, ['admin', 'ceo']),
    isNotNull(users.activatedAt),
    isNull(users.disabledAt),
  )

  const account = await db.select({ id: users.id })
    .from(totpEnrollmentChallenges)
    .innerJoin(users, eq(users.id, totpEnrollmentChallenges.userId))
    .where(eligibleChallenge())
    .get()

  if (!account) {
    return null
  }

  const encryptedSecret = await encryptTotpSecret(key, account.id, createTotpSecret())

  await db.insert(userTotp).select(db.select({
    userId: users.id,
    encryptedSecret: sql<string>`${encryptedSecret}`.as('encrypted_secret'),
    confirmedAt: sql<null>`NULL`.as('confirmed_at'),
    lastAcceptedStep: sql<null>`NULL`.as('last_accepted_step'),
  }).from(totpEnrollmentChallenges)
    .innerJoin(users, eq(users.id, totpEnrollmentChallenges.userId))
    .where(and(eligibleChallenge(), eq(users.id, account.id))),
  ).onConflictDoNothing({ target: userTotp.userId })

  const pending = await db.select({
    username: users.username,
    encryptedSecret: userTotp.encryptedSecret,
  }).from(totpEnrollmentChallenges)
    .innerJoin(users, eq(users.id, totpEnrollmentChallenges.userId))
    .innerJoin(userTotp, eq(userTotp.userId, users.id))
    .where(and(eligibleChallenge(), eq(users.id, account.id), isNull(userTotp.confirmedAt)))
    .get()

  if (!pending) {
    return null
  }

  const secret = encodeBase32(await decryptTotpSecret(key, account.id, pending.encryptedSecret))
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(pending.username)}`
  const uri = `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`

  return { secret, uri }
}
