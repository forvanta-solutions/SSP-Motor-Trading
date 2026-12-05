import { z } from 'zod'
import { appointmentDecisionSchema } from '../../../../shared/validation/appointment-decision'
import { recordAppointmentDecision } from '../../../services/enquiries/record-appointment-decision'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const enquiryId = z.uuid().safeParse(getRouterParam(event, 'enquiryId'))
  const input = appointmentDecisionSchema.safeParse(await readAuthJson(event))
  if (!enquiryId.success || !input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid appointment decision' })
  }
  const result = await recordAppointmentDecision(db, session.id, enquiryId.data, input.data)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Appointment or session changed; reload and try again' })
  setResponseStatus(event, 201)
  return result
})
