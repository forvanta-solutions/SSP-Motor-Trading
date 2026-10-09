import { changePasswordSchema } from '../../../shared/validation/change-password'
import { changePassword } from '../../services/auth/change-password'
import { resolveSession } from '../../services/auth/session'
import { getLocalSessionContext, sessionCookieName, sessionCookieOptions } from '../../utils/local-session-request'
import { readAuthJson } from '../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, env } = getLocalSessionContext(event)
  const token = getCookie(event, sessionCookieName)
  const session = token ? await resolveSession(db, token) : null

  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Authentication required' })
  }

  const input = changePasswordSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid password change request' })
  }

  if (!env.LOCAL_LOGIN_LIMIT) {
    throw createError({ statusCode: 503, statusMessage: 'Password change unavailable' })
  }

  const limit = await env.LOCAL_LOGIN_LIMIT.limit({ key: `local-password-change:${session.userId}` })
  if (!limit.success) {
    throw createError({ statusCode: 429, statusMessage: 'Too many password change attempts' })
  }

  if (!await changePassword(db, session, input.data.currentPassword, input.data.newPassword)) {
    throw createError({ statusCode: 400, statusMessage: 'Password change could not be verified' })
  }

  deleteCookie(event, sessionCookieName, sessionCookieOptions)
  setResponseStatus(event, 204)
  return null
})
