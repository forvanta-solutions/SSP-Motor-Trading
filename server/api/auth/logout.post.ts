import { revokeSession } from '../../services/auth/session'
import { getLocalSessionContext, sessionCookieName, sessionCookieOptions } from '../../utils/local-session-request'

export default defineEventHandler(async (event) => {
  const { db } = getLocalSessionContext(event)
  const token = getCookie(event, sessionCookieName)

  if (token) {
    await revokeSession(db, token)
  }

  deleteCookie(event, sessionCookieName, sessionCookieOptions)
  setResponseStatus(event, 204)
  return null
})
