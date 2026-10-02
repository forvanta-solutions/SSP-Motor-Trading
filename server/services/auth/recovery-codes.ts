import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { userRecoveryCodes } from '../../../database/schema/user-recovery-codes'
import { userTotp } from '../../../database/schema/user-totp'
import { users } from '../../../database/schema/users'
import { recoveryCodePattern } from '../../../shared/validation/sign-in'
import { digestOpaqueToken, generateOpaqueToken } from './opaque-token'

type Database = ReturnType<typeof drizzle>
const recoveryCodeCount = 8

/** The caller must show the codes only to the authenticated account and never log them. */
export async function issueRecoveryCodes(
  db: Database,
  sessionToken: string,
  now = Date.now(),
): Promise<string[] | null> {
  if (!/^[0-9a-f]{64}$/.test(sessionToken)) {
    return null
  }

  const sessionDigest = await digestOpaqueToken(sessionToken)
  const values = Array.from({ length: recoveryCodeCount }, () => generateOpaqueToken().slice(0, 32))
  const digests = await Promise.all(values.map(digestOpaqueToken))
  const placeholders = digests.map(() => '(?)').join(', ')
  const result = await db.$client.prepare(`
    WITH code_digests(digest) AS (VALUES ${placeholders})
    INSERT INTO user_recovery_codes (code_digest, user_id, created_at)
    SELECT code_digests.digest, users.id, ?
    FROM code_digests
    CROSS JOIN user_sessions
    JOIN users ON users.id = user_sessions.user_id
    JOIN user_totp ON user_totp.user_id = users.id
    WHERE user_sessions.token_digest = ?
      AND user_sessions.created_at <= ?
      AND user_sessions.expires_at > ?
      AND user_sessions.revoked_at IS NULL
      AND user_sessions.mfa_verified_at IS NOT NULL
      AND users.role IN ('admin', 'ceo')
      AND users.activated_at IS NOT NULL
      AND users.disabled_at IS NULL
      AND user_totp.confirmed_at IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM user_recovery_codes WHERE user_id = users.id)
  `).bind(...digests, now, sessionDigest, now, now).run()

  if (result.meta.changes !== recoveryCodeCount) {
    return null
  }

  return values.map(value => value.replace(/(.{8})(?=.)/g, '$1-'))
}

export async function digestRecoveryCode(code: string): Promise<string | null> {
  if (!recoveryCodePattern.test(code)) {
    return null
  }

  return digestOpaqueToken(code.replaceAll('-', '').toLowerCase())
}

export function unusedRecoveryCodeForAccount(db: Database, userId: string, digest: string) {
  const eligibleAccount = db.select({ id: users.id }).from(users)
    .innerJoin(userTotp, eq(userTotp.userId, users.id))
    .where(and(
      eq(users.id, userId),
      inArray(users.role, ['admin', 'ceo']),
      isNotNull(users.activatedAt),
      isNull(users.disabledAt),
      isNotNull(userTotp.confirmedAt),
    ))

  return and(
    eq(userRecoveryCodes.codeDigest, digest),
    isNull(userRecoveryCodes.consumedAt),
    inArray(userRecoveryCodes.userId, eligibleAccount),
  )
}

/** Use only after password verification and rate limiting for the same account. */
export async function consumeRecoveryCode(
  db: Database,
  userId: string,
  code: string,
  now = Date.now(),
): Promise<boolean> {
  const digest = await digestRecoveryCode(code)

  if (!digest) {
    return false
  }

  const consumed = await db.update(userRecoveryCodes)
    .set({ consumedAt: now })
    .where(unusedRecoveryCodeForAccount(db, userId, digest))
    .returning({ userId: userRecoveryCodes.userId })

  return consumed.length === 1
}
