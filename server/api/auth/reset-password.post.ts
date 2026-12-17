import { drizzle } from 'drizzle-orm/d1'
import { createError, defineEventHandler, getHeader, setResponseHeader, setResponseStatus } from 'h3'
import { hasMinimumPasswordLength, passwordLinkSchema } from '../../../shared/validation/password-link'
import { redeemPasswordReset } from '../../services/auth/redeem-password-reset'
import { readAuthJson } from '../../utils/read-auth-json'
import { clientIpKey } from '../../utils/client-rate-limit-key'
import { resolveSessionOrigin } from '../../utils/local-session-request'

interface LocalPasswordResetEnv {
  ENABLE_LOCAL_PASSWORD_RESET?: string
  ENABLE_AUTH_SESSIONS?: string
  AUTH_APP_ORIGIN?: string
  LOCAL_SESSION_ORIGIN?: string
  DB?: Parameters<typeof drizzle>[0]
  PASSWORD_RESET_LIMIT?: {
    limit: (input: { key: string }) => Promise<{ success: boolean }>
  }
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as LocalPasswordResetEnv | undefined

  if (env?.ENABLE_LOCAL_PASSWORD_RESET !== 'true' && env?.ENABLE_AUTH_SESSIONS !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  const origin = env.ENABLE_AUTH_SESSIONS === 'true'
    ? resolveSessionOrigin(env)
    : env.LOCAL_SESSION_ORIGIN

  if (!origin) {
    throw createError({ statusCode: 503, statusMessage: 'Password reset unavailable' })
  }

  if (getHeader(event, 'origin') !== origin) {
    throw createError({ statusCode: 403, statusMessage: 'Invalid request origin' })
  }

  if (!env.DB || !env.PASSWORD_RESET_LIMIT) {
    throw createError({ statusCode: 503, statusMessage: 'Password reset unavailable' })
  }

  const { success } = await env.PASSWORD_RESET_LIMIT.limit({ key: clientIpKey(event, 'password-reset') })

  if (!success) {
    throw createError({ statusCode: 429, statusMessage: 'Too many password reset attempts' })
  }

  const input = passwordLinkSchema.safeParse(await readAuthJson(event))

  if (!input.success || !hasMinimumPasswordLength(input.data.password)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid password reset request' })
  }

  if (!await redeemPasswordReset(drizzle(env.DB), input.data.token, input.data.password)) {
    throw createError({ statusCode: 400, statusMessage: 'Reset link is invalid or unavailable' })
  }

  setResponseStatus(event, 204)
  return null
})
