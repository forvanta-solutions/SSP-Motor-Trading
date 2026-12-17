import { drizzle } from 'drizzle-orm/d1'
import { createError, getHeader, setResponseHeader } from 'h3'
import type { H3Event } from 'h3'
import type { ZodType } from 'zod'
import { importTotpEncryptionKey } from '../services/auth/totp-secret'
import { readAuthJson } from './read-auth-json'
import { clientIpKey } from './client-rate-limit-key'
import { resolveSessionOrigin } from './local-session-request'

interface TotpEnrollmentEnv {
  ENABLE_LOCAL_TOTP_ENROLLMENT?: string
  ENABLE_AUTH_SESSIONS?: string
  AUTH_APP_ORIGIN?: string
  TOTP_ENCRYPTION_KEY?: string
  DB?: Parameters<typeof drizzle>[0]
  TOTP_ENROLLMENT_LIMIT?: {
    limit: (input: { key: string }) => Promise<{ success: boolean }>
  }
}

export async function readLocalTotpEnrollmentRequest<Input>(
  event: H3Event,
  schema: ZodType<Input>,
) {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const env = event.context.cloudflare?.env as TotpEnrollmentEnv | undefined

  if (env?.ENABLE_LOCAL_TOTP_ENROLLMENT !== 'true' && env?.ENABLE_AUTH_SESSIONS !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  const origin = resolveSessionOrigin(env)

  if (env.ENABLE_AUTH_SESSIONS === 'true' && (!origin || getHeader(event, 'origin') !== origin)) {
    throw createError({ statusCode: 403, statusMessage: 'Invalid request origin' })
  }

  if (!env.DB || !env.TOTP_ENROLLMENT_LIMIT
    || !env.TOTP_ENCRYPTION_KEY || !/^[0-9a-f]{64}$/i.test(env.TOTP_ENCRYPTION_KEY)) {
    throw createError({ statusCode: 503, statusMessage: 'TOTP enrollment unavailable' })
  }

  const { success } = await env.TOTP_ENROLLMENT_LIMIT.limit({ key: clientIpKey(event, 'totp-enrollment') })

  if (!success) {
    throw createError({ statusCode: 429, statusMessage: 'Too many enrollment attempts' })
  }

  const parsed = schema.safeParse(await readAuthJson(event))

  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid enrollment request' })
  }

  return {
    input: parsed.data,
    db: drizzle(env.DB),
    key: await importTotpEncryptionKey(env.TOTP_ENCRYPTION_KEY),
  }
}
