import { accountInvitationSchema } from '../../../../shared/validation/account-invitation'
import { inviteAccount } from '../../../services/auth/invite-account'
import { requireLocalInvitationAdmin } from '../../../utils/local-admin-invitation-request'
import { readAuthJson } from '../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { binding, token } = await requireLocalInvitationAdmin(event)
  const parsed = accountInvitationSchema.safeParse(await readAuthJson(event))

  if (!parsed.success || !parsed.data.email.endsWith('@example.test')) {
    throw createError({ statusCode: 400, statusMessage: 'Provide a valid synthetic invitation' })
  }

  const invitation = await inviteAccount(binding, token, parsed.data).catch((error: unknown) => {
    if (error instanceof Error && /UNIQUE constraint failed/i.test(error.message)) {
      throw createError({ statusCode: 409, statusMessage: 'Account conflicts with an existing account' })
    }

    throw createError({ statusCode: 500, statusMessage: 'Invitation could not be issued' })
  })

  if (!invitation) {
    throw createError({ statusCode: 403, statusMessage: 'Invitation unavailable' })
  }

  setResponseStatus(event, 201)
  return invitation
})
