import { totpEnrollmentConfirmSchema } from '../../../../shared/validation/totp-enrollment'
import { confirmTotpEnrollment } from '../../../services/auth/confirm-totp-enrollment'
import { readLocalTotpEnrollmentRequest } from '../../../utils/local-totp-enrollment-request'

export default defineEventHandler(async (event) => {
  const { db, input, key } = await readLocalTotpEnrollmentRequest(event, totpEnrollmentConfirmSchema)

  if (!await confirmTotpEnrollment(db, key, input.token, input.code)) {
    throw createError({ statusCode: 400, statusMessage: 'Enrollment challenge or code is invalid' })
  }

  setResponseStatus(event, 204)
  return null
})
