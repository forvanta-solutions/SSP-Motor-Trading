import type { H3Event } from 'h3'
import { createError, getCookie } from 'h3'
import { resolveSession } from '../services/auth/session'
import { getLocalSessionContext, sessionCookieName } from './local-session-request'

type AccountRole = 'admin' | 'ceo' | 'manager' | 'staff' | 'representative'

export async function requireLocalRole(
  event: H3Event,
  allowedRoles: readonly AccountRole[],
  forbiddenMessage = 'Access denied',
) {
  const context = getLocalSessionContext(event)
  const token = getCookie(event, sessionCookieName)
  const session = token ? await resolveSession(context.db, token) : null

  if (!token || !session) {
    throw createError({ statusCode: 401, statusMessage: 'Authentication required' })
  }

  if (!allowedRoles.some(role => role === session.role)) {
    throw createError({ statusCode: 403, statusMessage: forbiddenMessage })
  }

  return { ...context, token, session }
}
