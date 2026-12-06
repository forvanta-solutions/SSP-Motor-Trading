import { z } from 'zod'
import { sendAppointmentConfirmation } from '../../../services/enquiries/send-appointment-confirmation'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'

const inputSchema = z.strictObject({ decisionId: z.uuid() })

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const enquiryId = z.uuid().safeParse(getRouterParam(event, 'enquiryId'))
  const input = inputSchema.safeParse(await readAuthJson(event))
  if (!enquiryId.success || !input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid appointment email request' })
  }
  const env = event.context.cloudflare?.env as { BREVO_API_KEY?: string, BREVO_SENDER_EMAIL?: string } | undefined
  if (!env?.BREVO_API_KEY || !env.BREVO_SENDER_EMAIL) {
    throw createError({ statusCode: 503, statusMessage: 'Appointment email unavailable' })
  }
  const result = await sendAppointmentConfirmation(db, session.id, enquiryId.data, input.data.decisionId, {
    apiKey: env.BREVO_API_KEY, senderEmail: env.BREVO_SENDER_EMAIL,
  })
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Confirmation unavailable or already attempted' })
  return result
})
