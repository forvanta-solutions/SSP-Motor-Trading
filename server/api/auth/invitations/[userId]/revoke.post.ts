import { revokeAccountInvitation } from '../../../../services/auth/manage-invitation'
import { requireInvitationAccountId, requireLocalInvitationAdmin } from '../../../../utils/local-admin-invitation-request'

export default defineEventHandler(async (event) => {
  const { binding, token } = await requireLocalInvitationAdmin(event)
  const userId = requireInvitationAccountId(event)

  if (!await revokeAccountInvitation(binding, token, userId)) {
    throw createError({ statusCode: 404, statusMessage: 'Invitation unavailable' })
  }

  setResponseStatus(event, 204)
  return null
})
