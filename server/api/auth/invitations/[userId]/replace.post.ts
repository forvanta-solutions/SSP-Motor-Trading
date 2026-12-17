import { eq } from 'drizzle-orm'
import { users } from '../../../../../database/schema/users'
import { replaceAccountInvitation } from '../../../../services/auth/manage-invitation'
import { isInvitationEmailAllowed } from '../../../../utils/invitation-email-policy'
import { requireInvitationAccountId, requireLocalInvitationAdmin } from '../../../../utils/local-admin-invitation-request'

export default defineEventHandler(async (event) => {
  const { db, binding, token } = await requireLocalInvitationAdmin(event)
  const userId = requireInvitationAccountId(event)
  const account = await db.select({ email: users.email }).from(users).where(eq(users.id, userId)).get()

  if (!account || !isInvitationEmailAllowed(event.context.cloudflare?.env, account.email)) {
    throw createError({ statusCode: 404, statusMessage: 'Invitation unavailable' })
  }

  const replacement = await replaceAccountInvitation(binding, token, userId)

  if (!replacement) {
    throw createError({ statusCode: 404, statusMessage: 'Invitation unavailable' })
  }

  setResponseStatus(event, 201)
  return replacement
})
