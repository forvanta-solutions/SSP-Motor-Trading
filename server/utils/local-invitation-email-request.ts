import type { H3Event } from 'h3'
import { z } from 'zod'
import { getInvitationAppOrigin } from '../services/auth/invitation-email'
import { requireLocalInvitationAdmin } from './local-admin-invitation-request'

interface LocalInvitationEmailEnv {
  ENABLE_LOCAL_INVITATION_EMAIL?: string
  ENABLE_LOCAL_INVITATION_ACTIVATION?: string
  LOCAL_SESSION_ORIGIN?: string
  INVITATION_EMAIL_APP_ORIGIN?: string
  BREVO_SENDER_EMAIL?: string
  BREVO_API_KEY?: string
}

export async function requireLocalInvitationEmailRequest(event: H3Event) {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as LocalInvitationEmailEnv | undefined

  if (env?.ENABLE_LOCAL_INVITATION_EMAIL !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  const admin = await requireLocalInvitationAdmin(event)
  const { INVITATION_EMAIL_APP_ORIGIN: origin, BREVO_SENDER_EMAIL: senderEmail, BREVO_API_KEY: apiKey } = env

  if (env.ENABLE_LOCAL_INVITATION_ACTIVATION !== 'true'
    || !origin || !senderEmail || !z.email().safeParse(senderEmail).success || !apiKey?.trim()) {
    throw createError({ statusCode: 503, statusMessage: 'Invitation email unavailable' })
  }

  let appOrigin: string

  try {
    appOrigin = getInvitationAppOrigin(origin).origin
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Invitation email unavailable' })
  }

  if (appOrigin !== env.LOCAL_SESSION_ORIGIN) {
    throw createError({ statusCode: 503, statusMessage: 'Invitation email unavailable' })
  }

  return { ...admin, config: { appOrigin, senderEmail, apiKey } }
}
