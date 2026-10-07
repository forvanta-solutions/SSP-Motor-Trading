import { z } from 'zod'
import { deactivateAccount } from '../../../../services/auth/deactivate-account'
import { requireLocalInvitationAdmin } from '../../../../utils/local-admin-invitation-request'
import { readAuthJson } from '../../../../utils/read-auth-json'

const deactivationSchema = z.strictObject({ reason: z.string().trim().min(1).max(500) })

export default defineEventHandler(async (event) => {
  const { binding, token } = await requireLocalInvitationAdmin(event)
  const userId = z.uuid().safeParse(getRouterParam(event, 'userId'))
  const input = deactivationSchema.safeParse(await readAuthJson(event))

  if (!userId.success || !input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Provide a valid account ID and deactivation reason' })
  }

  if (!await deactivateAccount(binding, token, userId.data, input.data.reason)) {
    throw createError({ statusCode: 404, statusMessage: 'Account unavailable for deactivation' })
  }

  setResponseStatus(event, 204)
  return null
})
