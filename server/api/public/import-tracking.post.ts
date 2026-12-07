import { drizzle } from 'drizzle-orm/d1'
import { publicImportTrackingSchema } from '../../../shared/validation/public-import-tracking'
import { readPublicImportTracking } from '../../services/public/import-tracking'
import { verifyTurnstile } from '../../services/public/verify-turnstile'
import { readAuthJson } from '../../utils/read-auth-json'

interface RateLimitBinding {
  limit: (input: { key: string }) => Promise<{ success: boolean }>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as {
    DB?: Parameters<typeof drizzle>[0]
    PUBLIC_IMPORT_TRACKING_LIMIT?: RateLimitBinding
    TURNSTILE_SECRET?: string
    TURNSTILE_EXPECTED_HOSTNAME?: string
  } | undefined
  if (!env?.DB || !env.PUBLIC_IMPORT_TRACKING_LIMIT || !env.TURNSTILE_SECRET || !env.TURNSTILE_EXPECTED_HOSTNAME) {
    throw createError({ statusCode: 503, statusMessage: 'Tracking unavailable' })
  }
  const ip = getHeader(event, 'cf-connecting-ip') || 'local-visitor'
  const { success } = await env.PUBLIC_IMPORT_TRACKING_LIMIT.limit({ key: ip })
  if (!success) throw createError({ statusCode: 429, statusMessage: 'Too many requests; try again later' })
  const input = publicImportTrackingSchema.safeParse(await readAuthJson(event, 4096))
  if (!input.success || !await verifyTurnstile(input.data.turnstileToken, env.TURNSTILE_SECRET, env.TURNSTILE_EXPECTED_HOSTNAME)) {
    throw createError({ statusCode: 404, statusMessage: 'Tracking unavailable for these details' })
  }
  const result = await readPublicImportTracking(drizzle(env.DB), input.data.reference, input.data.phone)
  if (!result) throw createError({ statusCode: 404, statusMessage: 'Tracking unavailable for these details' })
  return result
})
