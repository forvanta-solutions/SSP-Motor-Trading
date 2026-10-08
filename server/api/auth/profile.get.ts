import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import { users } from '../../../database/schema/users'
import { resolveSession } from '../../services/auth/session'
import { getLocalSessionContext, sessionCookieName } from '../../utils/local-session-request'

export default defineEventHandler(async (event) => {
  const { db } = getLocalSessionContext(event)
  const token = getCookie(event, sessionCookieName)
  const session = token ? await resolveSession(db, token) : null

  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Authentication required' })
  }

  const profile = await db.select({
    name: users.name,
    username: users.username,
    email: users.email,
    phone: users.phone,
    role: users.role,
  }).from(users).where(and(
    eq(users.id, session.userId),
    eq(users.role, session.role),
    isNotNull(users.activatedAt),
    isNull(users.disabledAt),
  )).get()

  if (!profile) {
    throw createError({ statusCode: 401, statusMessage: 'Authentication required' })
  }

  return profile
})
