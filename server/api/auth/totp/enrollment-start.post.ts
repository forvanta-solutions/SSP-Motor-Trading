import { totpEnrollmentStartSchema } from '../../../../shared/validation/totp-enrollment'
import { startTotpEnrollment } from '../../../services/auth/start-totp-enrollment'
import { readLocalTotpEnrollmentRequest } from '../../../utils/local-totp-enrollment-request'

export default defineEventHandler(async (event) => {
  const { db, input, key } = await readLocalTotpEnrollmentRequest(event, totpEnrollmentStartSchema)
  const setup = await startTotpEnrollment(db, key, input.token)

  if (!setup) {
    throw createError({ statusCode: 400, statusMessage: 'Enrollment challenge is invalid or unavailable' })
  }

  return setup
})
