import type { H3Event } from 'h3'
import { z } from 'zod'
import { resolveSession } from '../services/auth/session'
import { getLocalSessionContext, sessionCookieName } from './local-session-request'

const accountIdSchema = z.uuid()

export async function requireLocalInvitationAdmin(event: H3Event) {
  const { db } = getLocalSessionContext(event)
  const token = getCookie(event, sessionCookieName)
  const session = token ? await resolveSession(db, token) : null

  if (!token || !session) {
    throw createError({ statusCode: 401, statusMessage: 'Authentication required' })
  }

  if (session.role !== 'admin') {
    throw createError({ statusCode: 403, statusMessage: 'Admin access required' })
  }

  return { db, binding: db.$client, token }
}

export function requireInvitationAccountId(event: H3Event) {
  const result = accountIdSchema.safeParse(getRouterParam(event, 'userId'))

  if (!result.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid account ID' })
  }

  return result.data
}
