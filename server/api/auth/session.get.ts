import { resolveSession } from '../../services/auth/session'
import { getLocalSessionContext, sessionCookieName } from '../../utils/local-session-request'

export default defineEventHandler(async (event) => {
  const { db } = getLocalSessionContext(event)
  const token = getCookie(event, sessionCookieName)
  const session = token ? await resolveSession(db, token) : null

  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Authentication required' })
  }

  return { userId: session.userId, role: session.role, expiresAt: session.expiresAt }
})
