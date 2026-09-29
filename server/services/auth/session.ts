import { and, eq, gt, isNotNull, isNull, lte, notInArray, or } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { userSessions } from '../../../database/schema/user-sessions'
import { users } from '../../../database/schema/users'
import { digestOpaqueToken } from './opaque-token'

type Database = ReturnType<typeof drizzle>
const tokenPattern = /^[0-9a-f]{64}$/

export async function resolveSession(db: Database, token: string, now = Date.now()) {
  if (!tokenPattern.test(token)) {
    return null
  }

  const tokenDigest = await digestOpaqueToken(token)
  const session = await db.select({
    id: userSessions.id,
    userId: userSessions.userId,
    role: users.role,
    expiresAt: userSessions.expiresAt,
  }).from(userSessions)
    .innerJoin(users, eq(users.id, userSessions.userId))
    .where(and(
      eq(userSessions.tokenDigest, tokenDigest),
      isNull(userSessions.revokedAt),
      lte(userSessions.createdAt, now),
      gt(userSessions.expiresAt, now),
      isNotNull(users.activatedAt),
      isNull(users.disabledAt),
      or(notInArray(users.role, ['admin', 'ceo']), isNotNull(userSessions.mfaVerifiedAt)),
    ))
    .get()

  return session ?? null
}

export async function revokeSession(db: Database, token: string, now = Date.now()): Promise<boolean> {
  if (!tokenPattern.test(token)) {
    return false
  }

  const tokenDigest = await digestOpaqueToken(token)
  const revoked = await db.update(userSessions)
    .set({ revokedAt: now })
    .where(and(eq(userSessions.tokenDigest, tokenDigest), isNull(userSessions.revokedAt)))
    .returning({ id: userSessions.id })

  return revoked.length === 1
}
