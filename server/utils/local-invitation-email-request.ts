import type { H3Event } from 'h3'
import { z } from 'zod'
import { getAuthEmailOrigin } from '../services/auth/auth-email-link'
import { requireLocalInvitationAdmin } from './local-admin-invitation-request'
import { resolveSessionOrigin } from './local-session-request'

interface LocalInvitationEmailEnv {
  ENABLE_LOCAL_INVITATION_EMAIL?: string
  ENABLE_LOCAL_INVITATION_ACTIVATION?: string
  ENABLE_AUTH_SESSIONS?: string
  AUTH_APP_ORIGIN?: string
  LOCAL_SESSION_ORIGIN?: string
  INVITATION_EMAIL_APP_ORIGIN?: string
  BREVO_SENDER_EMAIL?: string
  BREVO_API_KEY?: string
}

export async function requireLocalInvitationEmailRequest(event: H3Event) {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as LocalInvitationEmailEnv | undefined

  if (env?.ENABLE_LOCAL_INVITATION_EMAIL !== 'true' && env?.ENABLE_AUTH_SESSIONS !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  const admin = await requireLocalInvitationAdmin(event)
  const { INVITATION_EMAIL_APP_ORIGIN: origin, BREVO_SENDER_EMAIL: senderEmail, BREVO_API_KEY: apiKey } = env

  if ((env.ENABLE_LOCAL_INVITATION_ACTIVATION !== 'true' && env.ENABLE_AUTH_SESSIONS !== 'true')
    || !origin || !senderEmail || !z.email().safeParse(senderEmail).success || !apiKey?.trim()) {
    throw createError({ statusCode: 503, statusMessage: 'Invitation email unavailable' })
  }

  let appOrigin: string

  try {
    appOrigin = getAuthEmailOrigin(origin).origin
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Invitation email unavailable' })
  }

  const expectedOrigin = env.ENABLE_AUTH_SESSIONS === 'true'
    ? resolveSessionOrigin(env)
    : env.LOCAL_SESSION_ORIGIN

  if (appOrigin !== expectedOrigin) {
    throw createError({ statusCode: 503, statusMessage: 'Invitation email unavailable' })
  }

  return { ...admin, config: { appOrigin, senderEmail, apiKey } }
}
