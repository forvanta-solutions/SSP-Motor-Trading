import { z } from 'zod'
import { authorizeAppointmentEmailRetrySchema } from '../../../../../shared/validation/appointment-email-retry'
import { authorizeInvitationEmailRetry } from '../../../../services/auth/authorize-invitation-email-retry'
import { requireLocalRole } from '../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['admin'])
  const id = z.uuid().safeParse(getRouterParam(event, 'attemptId'))
  const input = authorizeAppointmentEmailRetrySchema.safeParse(await readAuthJson(event))
  if (!id.success || !input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid invitation retry authorization' })
  }
  if (!await authorizeInvitationEmailRetry(db, session.id, id.data, input.data)) {
    throw createError({ statusCode: 409, statusMessage: 'Invitation attempt is no longer eligible for manual retry' })
  }
  setResponseStatus(event, 204)
  return null
})
