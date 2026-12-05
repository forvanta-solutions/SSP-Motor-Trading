import { drizzle } from 'drizzle-orm/d1'
import { publicEnquirySchema } from '../../../../shared/validation/public-enquiry'
import { createPublicEnquiry } from '../../../services/enquiries/create-public-enquiry'
import { verifyTurnstile } from '../../../services/public/verify-turnstile'
import { readAuthJson } from '../../../utils/read-auth-json'

interface RateLimitBinding {
  limit: (input: { key: string }) => Promise<{ success: boolean }>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as {
    DB?: Parameters<typeof drizzle>[0]
    PUBLIC_ENQUIRY_LIMIT?: RateLimitBinding
    TURNSTILE_SECRET?: string
    TURNSTILE_EXPECTED_HOSTNAME?: string
  } | undefined
  if (!env?.DB || !env.PUBLIC_ENQUIRY_LIMIT || !env.TURNSTILE_SECRET || !env.TURNSTILE_EXPECTED_HOSTNAME) {
    throw createError({ statusCode: 503, statusMessage: 'Enquiries unavailable' })
  }
  const ip = getHeader(event, 'cf-connecting-ip') || 'local-visitor'
  const { success } = await env.PUBLIC_ENQUIRY_LIMIT.limit({ key: ip })
  if (!success) throw createError({ statusCode: 429, statusMessage: 'Too many enquiries; try again later' })
  const input = publicEnquirySchema.safeParse(await readAuthJson(event))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Check your enquiry details and consent' })
  if (!await verifyTurnstile(input.data.turnstileToken, env.TURNSTILE_SECRET, env.TURNSTILE_EXPECTED_HOSTNAME)) {
    throw createError({ statusCode: 400, statusMessage: 'Verification expired; try again' })
  }
  const result = await createPublicEnquiry(drizzle(env.DB), input.data)
  if (!result) throw createError({ statusCode: 400, statusMessage: 'Selected vehicle is unavailable' })
  setResponseStatus(event, 201)
  return result
})
