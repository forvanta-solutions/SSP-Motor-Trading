import { drizzle } from 'drizzle-orm/d1'
import { publicImportRequestSchema } from '../../../../shared/validation/public-import-request'
import { createPublicImportRequest } from '../../../services/enquiries/create-public-import-request'
import { verifyTurnstile } from '../../../services/public/verify-turnstile'
import { readAuthJson } from '../../../utils/read-auth-json'

interface RateLimitBinding {
  limit: (input: { key: string }) => Promise<{ success: boolean }>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as {
    DB?: Parameters<typeof drizzle>[0]
    PUBLIC_IMPORT_REQUEST_LIMIT?: RateLimitBinding
    TURNSTILE_SECRET?: string
    TURNSTILE_EXPECTED_HOSTNAME?: string
  } | undefined
  if (!env?.DB || !env.PUBLIC_IMPORT_REQUEST_LIMIT || !env.TURNSTILE_SECRET || !env.TURNSTILE_EXPECTED_HOSTNAME) {
    throw createError({ statusCode: 503, statusMessage: 'Import requests unavailable' })
  }
  const ip = getHeader(event, 'cf-connecting-ip') || 'local-visitor'
  const { success } = await env.PUBLIC_IMPORT_REQUEST_LIMIT.limit({ key: ip })
  if (!success) throw createError({ statusCode: 429, statusMessage: 'Too many requests; try again later' })
  const input = publicImportRequestSchema.safeParse(await readAuthJson(event, 8192))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Check your import request and consent' })
  if (!await verifyTurnstile(input.data.turnstileToken, env.TURNSTILE_SECRET, env.TURNSTILE_EXPECTED_HOSTNAME)) {
    throw createError({ statusCode: 400, statusMessage: 'Verification expired; try again' })
  }
  const result = await createPublicImportRequest(drizzle(env.DB), input.data)
  setResponseStatus(event, 201)
  return result
})
