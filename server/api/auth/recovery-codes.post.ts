import { issueRecoveryCodes } from '../../services/auth/recovery-codes'
import { resolveSession } from '../../services/auth/session'
import { getLocalSessionContext, sessionCookieName } from '../../utils/local-session-request'

export default defineEventHandler(async (event) => {
  const { db } = getLocalSessionContext(event)
  const token = getCookie(event, sessionCookieName)
  const session = token ? await resolveSession(db, token) : null

  if (!token || !session) {
    throw createError({ statusCode: 401, statusMessage: 'Authentication required' })
  }

  if (session.role !== 'admin' && session.role !== 'ceo') {
    throw createError({ statusCode: 403, statusMessage: 'Recovery code setup is restricted' })
  }

  const codes = await issueRecoveryCodes(db, token)

  if (!codes) {
    throw createError({ statusCode: 409, statusMessage: 'Recovery codes are unavailable or already generated' })
  }

  setResponseStatus(event, 201)
  return { codes }
})
