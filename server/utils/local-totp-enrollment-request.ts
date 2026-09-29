import { drizzle } from 'drizzle-orm/d1'
import type { H3Event } from 'h3'
import type { ZodType } from 'zod'
import { importTotpEncryptionKey } from '../services/auth/totp-secret'

interface TotpEnrollmentEnv {
  ENABLE_LOCAL_TOTP_ENROLLMENT?: string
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

  if (env?.ENABLE_LOCAL_TOTP_ENROLLMENT !== 'true') {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  if (!env.DB || !env.TOTP_ENROLLMENT_LIMIT
    || !env.TOTP_ENCRYPTION_KEY || !/^[0-9a-f]{64}$/i.test(env.TOTP_ENCRYPTION_KEY)) {
    throw createError({ statusCode: 503, statusMessage: 'TOTP enrollment unavailable' })
  }

  const { success } = await env.TOTP_ENROLLMENT_LIMIT.limit({ key: 'local-totp-enrollment' })

  if (!success) {
    throw createError({ statusCode: 429, statusMessage: 'Too many enrollment attempts' })
  }

  const contentType = getHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase()

  if (contentType !== 'application/json') {
    throw createError({ statusCode: 415, statusMessage: 'Expected application/json' })
  }

  const length = getHeader(event, 'content-length')

  if (length === undefined) {
    throw createError({ statusCode: 411, statusMessage: 'Content-Length required' })
  }

  if (!/^\d+$/.test(length) || Number(length) > 4096) {
    throw createError({ statusCode: 413, statusMessage: 'Request body too large' })
  }

  const body: unknown = await readBody(event).catch(() => {
    throw createError({ statusCode: 400, statusMessage: 'Invalid enrollment request' })
  })
  const parsed = schema.safeParse(body)

  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid enrollment request' })
  }

  return {
    input: parsed.data,
    db: drizzle(env.DB),
    key: await importTotpEncryptionKey(env.TOTP_ENCRYPTION_KEY),
  }
}
