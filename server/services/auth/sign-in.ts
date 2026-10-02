import { and, eq, exists, isNotNull, isNull, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { userRecoveryCodes } from '../../../database/schema/user-recovery-codes'
import { sessionLifetimeMs, userSessions } from '../../../database/schema/user-sessions'
import { users } from '../../../database/schema/users'
import { digestOpaqueToken, generateOpaqueToken } from './opaque-token'
import { digestRecoveryCode, unusedRecoveryCodeForAccount } from './recovery-codes'
import { verifyLoginCredentials } from './verify-login'
import { verifyLoginTotp } from './verify-login-totp'

type Database = ReturnType<typeof drizzle>

interface SignInInput {
  username: string
  password: string
  totpCode?: string
  recoveryCode?: string
}

/** The calling endpoint must validate the request and rate-limit attempts. */
export async function signIn(
  db: Database,
  input: SignInInput,
  totpKey?: CryptoKey,
  clock = Date.now,
) {
  if (input.totpCode !== undefined && input.recoveryCode !== undefined) {
    return null
  }

  const account = await verifyLoginCredentials(db, input.username, input.password)

  if (!account) {
    return null
  }

  const recoveryDigest = input.recoveryCode === undefined ? null : await digestRecoveryCode(input.recoveryCode)

  if (input.recoveryCode !== undefined && (!account.requiresTotp || !recoveryDigest)) {
    return null
  }

  if (account.requiresTotp && !recoveryDigest && (
    !totpKey || !input.totpCode
    || !await verifyLoginTotp(db, totpKey, account.userId, input.totpCode, clock())
  )) {
    return null
  }

  const id = crypto.randomUUID()
  const token = generateOpaqueToken()
  const tokenDigest = await digestOpaqueToken(token)
  const createdAt = clock()
  const expiresAt = createdAt + sessionLifetimeMs
  const mfaVerifiedAt = account.requiresTotp ? createdAt : null
  const recoveryCode = recoveryDigest
    ? unusedRecoveryCodeForAccount(db, account.userId, recoveryDigest)
    : null

  const verifiedAccount = db.select({
    id: sql<string>`${id}`.as('id'),
    userId: users.id,
    tokenDigest: sql<string>`${tokenDigest}`.as('token_digest'),
    createdAt: sql<number>`${createdAt}`.as('created_at'),
    expiresAt: sql<number>`${expiresAt}`.as('expires_at'),
    mfaVerifiedAt: sql<number | null>`${mfaVerifiedAt}`.as('mfa_verified_at'),
    revokedAt: sql<null>`NULL`.as('revoked_at'),
  }).from(users).where(and(
    eq(users.id, account.userId),
    eq(users.role, account.role),
    eq(users.passwordHash, account.passwordHash),
    isNotNull(users.activatedAt),
    isNull(users.disabledAt),
    recoveryCode
      ? exists(db.select({ digest: userRecoveryCodes.codeDigest }).from(userRecoveryCodes).where(recoveryCode))
      : undefined,
  ))

  const issueSession = db.insert(userSessions)
    .select(verifiedAccount)
    .returning({ id: userSessions.id })

  if (recoveryCode) {
    const insertedSession = db.select({ id: userSessions.id }).from(userSessions).where(and(
      eq(userSessions.id, id),
      eq(userSessions.tokenDigest, tokenDigest),
      eq(userSessions.userId, account.userId),
    ))
    const useRecoveryCode = db.update(userRecoveryCodes)
      .set({ consumedAt: createdAt })
      .where(and(recoveryCode, exists(insertedSession)))
      .returning({ digest: userRecoveryCodes.codeDigest })

    const [sessions, consumed] = await db.batch([issueSession, useRecoveryCode])

    return sessions.length === 1 && consumed.length === 1 ? { token, expiresAt } : null
  }

  const sessions = await issueSession
  return sessions.length === 1 ? { token, expiresAt } : null
}
