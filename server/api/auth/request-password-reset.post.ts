import { drizzle } from 'drizzle-orm/d1'
import { createError, defineEventHandler, getHeader, setResponseHeader, setResponseStatus } from 'h3'
import { passwordResetEmailSchema, passwordResetRequestSchema } from '../../../shared/validation/password-reset-request'
import { getAuthEmailOrigin } from '../../services/auth/auth-email-link'
import { digestOpaqueToken } from '../../services/auth/opaque-token'
import { createPasswordResetDelivery } from '../../services/auth/password-reset-email'
import { passwordResetReply, requestPasswordReset } from '../../services/auth/request-password-reset'
import { readAuthJson } from '../../utils/read-auth-json'

interface LocalPasswordResetRequestEnv {
  ENABLE_LOCAL_PASSWORD_RESET_REQUEST?: string
  ENABLE_LOCAL_PASSWORD_RESET?: string
  LOCAL_SESSION_ORIGIN?: string
  PASSWORD_RESET_EMAIL_APP_ORIGIN?: string
  BREVO_API_KEY?: string
  BREVO_SENDER_EMAIL?: string
  DB?: Parameters<typeof drizzle>[0]
  PASSWORD_RESET_LIMIT?: {
    limit: (input: { key: string }) => Promise<{ success: boolean }>
  }
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as LocalPasswordResetRequestEnv | undefined

  if (env?.ENABLE_LOCAL_PASSWORD_RESET_REQUEST !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  const {
    DB: binding,
    PASSWORD_RESET_LIMIT: limiter,
    LOCAL_SESSION_ORIGIN: localOrigin,
    PASSWORD_RESET_EMAIL_APP_ORIGIN: configuredOrigin,
    BREVO_API_KEY: apiKey,
  } = env
  const sender = passwordResetEmailSchema.safeParse(env.BREVO_SENDER_EMAIL)

  if (env.ENABLE_LOCAL_PASSWORD_RESET !== 'true' || !binding || !limiter
    || !localOrigin || !configuredOrigin || !apiKey?.trim() || !sender.success
    || typeof event.context.waitUntil !== 'function') {
    throw createError({ statusCode: 503, statusMessage: 'Password reset request unavailable' })
  }

  let appOrigin: string

  try {
    appOrigin = getAuthEmailOrigin(configuredOrigin).origin
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Password reset request unavailable' })
  }

  if (appOrigin !== localOrigin) {
    throw createError({ statusCode: 503, statusMessage: 'Password reset request unavailable' })
  }

  if (getHeader(event, 'origin') !== localOrigin) {
    throw createError({ statusCode: 403, statusMessage: 'Invalid request origin' })
  }

  const { success } = await limiter.limit({ key: 'local-reset-request' })

  if (!success) {
    throw createError({ statusCode: 429, statusMessage: 'Too many password reset requests' })
  }

  const parsed = passwordResetRequestSchema.safeParse(await readAuthJson(event))

  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid password reset request' })
  }

  const email = parsed.data.email
  const db = drizzle(binding)
  const deliver = createPasswordResetDelivery({ appOrigin, senderEmail: sender.data, apiKey })

  event.context.waitUntil((async () => {
    const digest = await digestOpaqueToken(email.toLowerCase())
    const recipientLimit = await limiter.limit({ key: `local-reset-email:${digest}` })

    if (recipientLimit.success) {
      await requestPasswordReset(db, email, deliver)
    }
  })().catch(() => {
    console.warn('Password reset request processing failed')
  }))

  setResponseStatus(event, 202)
  return { message: passwordResetReply }
})
