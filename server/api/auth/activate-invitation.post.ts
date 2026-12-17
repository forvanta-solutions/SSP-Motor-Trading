import { drizzle } from 'drizzle-orm/d1'
import { createError, defineEventHandler, getHeader, readBody, setResponseHeader, setResponseStatus } from 'h3'
import { invitationActivationSchema } from '../../../shared/validation/invitation-activation'
import { hasMinimumPasswordLength, minimumPasswordLength } from '../../../shared/validation/password-link'
import { redeemInvitation } from '../../services/auth/redeem-invitation'
import { clientIpKey } from '../../utils/client-rate-limit-key'
import { resolveSessionOrigin } from '../../utils/local-session-request'

interface ActivationEnv {
  ENABLE_LOCAL_INVITATION_ACTIVATION?: string
  ENABLE_AUTH_SESSIONS?: string
  AUTH_APP_ORIGIN?: string
  DB?: Parameters<typeof drizzle>[0]
  INVITATION_ACTIVATION_LIMIT?: {
    limit: (input: { key: string }) => Promise<{ success: boolean }>
  }
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const env = event.context.cloudflare?.env as ActivationEnv | undefined

  if (env?.ENABLE_LOCAL_INVITATION_ACTIVATION !== 'true' && env?.ENABLE_AUTH_SESSIONS !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  const origin = resolveSessionOrigin(env)

  if (env.ENABLE_AUTH_SESSIONS === 'true' && (!origin || getHeader(event, 'origin') !== origin)) {
    throw createError({ statusCode: 403, statusMessage: 'Invalid request origin' })
  }

  if (!env.DB || !env.INVITATION_ACTIVATION_LIMIT) {
    throw createError({ statusCode: 503, statusMessage: 'Activation unavailable' })
  }

  const { success } = await env.INVITATION_ACTIVATION_LIMIT.limit({ key: clientIpKey(event, 'activation') })

  if (!success) {
    throw createError({ statusCode: 429, statusMessage: 'Too many activation attempts' })
  }

  const contentType = getHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase()

  if (contentType !== 'application/json') {
    throw createError({ statusCode: 415, statusMessage: 'Expected application/json' })
  }

  const contentLength = getHeader(event, 'content-length')

  if (contentLength === undefined) {
    throw createError({ statusCode: 411, statusMessage: 'Content-Length required' })
  }

  if (!/^\d+$/.test(contentLength) || Number(contentLength) > 4096) {
    throw createError({ statusCode: 413, statusMessage: 'Request body too large' })
  }

  const input = invitationActivationSchema.safeParse(await readBody(event))

  if (!input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid activation request' })
  }

  if (!hasMinimumPasswordLength(input.data.password)) {
    throw createError({
      statusCode: 400,
      statusMessage: `Password must be at least ${minimumPasswordLength} characters`,
    })
  }

  const activated = await redeemInvitation(drizzle(env.DB), input.data.token, input.data.password)

  if (!activated) {
    throw createError({ statusCode: 400, statusMessage: 'Invitation is invalid or unavailable' })
  }

  setResponseStatus(event, 204)
  return null
})
