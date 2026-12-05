import { drizzle } from 'drizzle-orm/d1'
import { publicAppointmentSchema } from '../../../../shared/validation/public-appointment'
import { createPublicAppointment } from '../../../services/enquiries/create-public-appointment'
import { verifyTurnstile } from '../../../services/public/verify-turnstile'
import { readAuthJson } from '../../../utils/read-auth-json'

interface RateLimitBinding {
  limit: (input: { key: string }) => Promise<{ success: boolean }>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as {
    DB?: Parameters<typeof drizzle>[0]
    PUBLIC_APPOINTMENT_LIMIT?: RateLimitBinding
    TURNSTILE_SECRET?: string
    TURNSTILE_EXPECTED_HOSTNAME?: string
  } | undefined
  if (!env?.DB || !env.PUBLIC_APPOINTMENT_LIMIT || !env.TURNSTILE_SECRET || !env.TURNSTILE_EXPECTED_HOSTNAME) {
    throw createError({ statusCode: 503, statusMessage: 'Appointments unavailable' })
  }
  const ip = getHeader(event, 'cf-connecting-ip') || 'local-visitor'
  const { success } = await env.PUBLIC_APPOINTMENT_LIMIT.limit({ key: ip })
  if (!success) throw createError({ statusCode: 429, statusMessage: 'Too many requests; try again later' })
  const input = publicAppointmentSchema.safeParse(await readAuthJson(event))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Check your appointment details and consent' })
  if (!await verifyTurnstile(input.data.turnstileToken, env.TURNSTILE_SECRET, env.TURNSTILE_EXPECTED_HOSTNAME)) {
    throw createError({ statusCode: 400, statusMessage: 'Verification expired; try again' })
  }
  const result = await createPublicAppointment(drizzle(env.DB), input.data)
  if (!result) throw createError({ statusCode: 400, statusMessage: 'Selected vehicle is unavailable' })
  setResponseStatus(event, 201)
  return result
})
