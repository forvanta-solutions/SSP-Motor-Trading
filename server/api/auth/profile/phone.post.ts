import { changePhoneSchema } from '../../../../shared/validation/change-phone'
import { changePhone } from '../../../services/auth/change-phone'
import { resolveSession } from '../../../services/auth/session'
import { getLocalSessionContext, sessionCookieName } from '../../../utils/local-session-request'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db } = getLocalSessionContext(event)
  const token = getCookie(event, sessionCookieName)
  const session = token ? await resolveSession(db, token) : null
  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Authentication required' })
  }

  const input = changePhoneSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('profile.changePhone', input.error, { phone: 'Enter a phone number of up to 32 characters.' })
  }

  if (!await changePhone(db.$client, session.id, input.data.phone)) {
    throw createError({ statusCode: 409, statusMessage: 'Phone number unchanged or session unavailable' })
  }

  setResponseStatus(event, 204)
  return null
})
