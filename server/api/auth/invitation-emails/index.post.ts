import { accountInvitationSchema } from '../../../../shared/validation/account-invitation'
import { issueInvitationEmail } from '../../../services/auth/issue-invitation-email'
import { requireLocalInvitationEmailRequest } from '../../../utils/local-invitation-email-request'
import { readAuthJson } from '../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, token, config } = await requireLocalInvitationEmailRequest(event)
  const parsed = accountInvitationSchema.safeParse(await readAuthJson(event))

  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid account invitation' })
  }

  const invitation = await issueInvitationEmail(db, token, {
    action: 'issue',
    account: parsed.data,
  }, config).catch((error: unknown) => {
    if (error instanceof Error && /UNIQUE constraint failed/i.test(error.message)) {
      throw createError({ statusCode: 409, statusMessage: 'Account conflicts with an existing account' })
    }

    throw createError({ statusCode: 500, statusMessage: 'Invitation email request failed' })
  })

  if (!invitation) {
    throw createError({ statusCode: 403, statusMessage: 'Invitation unavailable' })
  }

  setResponseStatus(event, 201)
  return invitation
})
