import { sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { users } from '../../../database/schema/users'
import { passwordHashIterations, verifyPassword } from './password'

type Database = ReturnType<typeof drizzle>

// A valid hash record for doing comparable work when no usable account exists.
const dummyHash = `pbkdf2-sha256-v3$${passwordHashIterations}$${'0'.repeat(32)}$${'0'.repeat(64)}`

/** Server-only credential snapshot for guarded authentication writes. */
export async function verifyLoginCredentials(
  db: Database,
  username: string,
  password: string,
) {
  const account = await db.select({
    id: users.id,
    role: users.role,
    passwordHash: users.passwordHash,
    activatedAt: users.activatedAt,
    disabledAt: users.disabledAt,
  }).from(users)
    .where(sql`lower(${users.username}) = lower(${username})`)
    .get()

  const usableHash = account
    && account.activatedAt !== null
    && account.disabledAt === null
    ? account.passwordHash
    : null

  const verified = await verifyPassword(password, usableHash ?? dummyHash)

  if (!account || !usableHash || !verified) {
    return null
  }

  return {
    userId: account.id,
    role: account.role,
    passwordHash: usableHash,
    requiresTotp: account.role === 'admin' || account.role === 'ceo',
  }
}

export async function verifyLogin(db: Database, username: string, password: string) {
  const account = await verifyLoginCredentials(db, username, password)

  return account ? { userId: account.userId, requiresTotp: account.requiresTotp } : null
}
