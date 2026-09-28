import { sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { users } from '../../../database/schema/users'
import { verifyPassword } from './password'

type Database = ReturnType<typeof drizzle>

// A valid hash record for doing comparable work when no usable account exists.
const dummyHash = `pbkdf2-sha256-v1$${'0'.repeat(32)}$${'0'.repeat(64)}`

export async function verifyLogin(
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
    requiresTotp: account.role === 'admin' || account.role === 'ceo',
  }
}
