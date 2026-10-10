import { issueRecoveryCodes } from '../../services/auth/recovery-codes'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, token } = await requireLocalRole(event, ['admin', 'ceo'], 'Recovery code setup is restricted')

  const codes = await issueRecoveryCodes(db, token)

  if (!codes) {
    throw createError({ statusCode: 409, statusMessage: 'Recovery codes are unavailable or already generated' })
  }

  setResponseStatus(event, 201)
  return { codes }
})
