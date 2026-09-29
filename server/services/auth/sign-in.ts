import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { sessionLifetimeMs, userSessions } from '../../../database/schema/user-sessions'
import { users } from '../../../database/schema/users'
import { digestOpaqueToken, generateOpaqueToken } from './opaque-token'
import { verifyLoginCredentials } from './verify-login'
import { verifyLoginTotp } from './verify-login-totp'

type Database = ReturnType<typeof drizzle>

interface SignInInput {
  username: string
  password: string
  totpCode?: string
}

/** The calling endpoint must validate the request and rate-limit attempts. */
export async function signIn(
  db: Database,
  input: SignInInput,
  totpKey?: CryptoKey,
  clock = Date.now,
) {
  const account = await verifyLoginCredentials(db, input.username, input.password)

  if (!account) {
    return null
  }

  if (account.requiresTotp && (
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
  ))

  const sessions = await db.insert(userSessions)
    .select(verifiedAccount)
    .returning({ id: userSessions.id })

  return sessions.length === 1 ? { token, expiresAt } : null
}
