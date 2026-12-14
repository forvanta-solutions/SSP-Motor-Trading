import { createError, defineEventHandler } from 'h3'
import { totpEnrollmentChallengeSchema } from '../../../../shared/validation/totp-enrollment'
import { issueTotpEnrollmentChallenge } from '../../../services/auth/issue-totp-enrollment-challenge'
import { readLocalTotpEnrollmentRequest } from '../../../utils/local-totp-enrollment-request'

export default defineEventHandler(async (event) => {
  const { db, input } = await readLocalTotpEnrollmentRequest(event, totpEnrollmentChallengeSchema)
  const challenge = await issueTotpEnrollmentChallenge(db, input.username, input.password)

  if (!challenge) {
    throw createError({ statusCode: 401, statusMessage: 'Enrollment unavailable for these credentials' })
  }

  return challenge
})
