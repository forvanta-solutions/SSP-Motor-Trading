import { issueInvitationEmail } from '../../../../services/auth/issue-invitation-email'
import { requireInvitationAccountId } from '../../../../utils/local-admin-invitation-request'
import { requireLocalInvitationEmailRequest } from '../../../../utils/local-invitation-email-request'

export default defineEventHandler(async (event) => {
  const { db, token, config } = await requireLocalInvitationEmailRequest(event)
  const userId = requireInvitationAccountId(event)
  const invitation = await issueInvitationEmail(db, token, { action: 'replace', userId }, config)
    .catch(() => {
      throw createError({ statusCode: 500, statusMessage: 'Invitation email request failed' })
    })

  if (!invitation) {
    throw createError({ statusCode: 404, statusMessage: 'Invitation unavailable' })
  }

  setResponseStatus(event, 201)
  return invitation
})
