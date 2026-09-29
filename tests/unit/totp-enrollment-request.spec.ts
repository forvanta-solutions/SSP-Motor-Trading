import { describe, expect, it } from 'vitest'
import {
  totpEnrollmentChallengeSchema,
  totpEnrollmentConfirmSchema,
  totpEnrollmentStartSchema,
} from '../../shared/validation/totp-enrollment'

const token = 'ab'.repeat(32)

describe('TOTP enrollment request validation', () => {
  it('preserves password input and rejects extra account fields', () => {
    const credentials = { username: 'test-admin', password: ' synthetic test password ' }

    expect(totpEnrollmentChallengeSchema.parse(credentials)).toEqual(credentials)
    expect(totpEnrollmentChallengeSchema.safeParse({ ...credentials, role: 'admin' }).success)
      .toBe(false)
  })

  it('requires a well-formed challenge token and rejects a client-supplied account ID', () => {
    expect(totpEnrollmentStartSchema.parse({ token })).toEqual({ token })
    expect(totpEnrollmentStartSchema.safeParse({ token: 'invalid' }).success).toBe(false)
    expect(totpEnrollmentStartSchema.safeParse({ token, userId: 'other-account' }).success)
      .toBe(false)
  })

  it('preserves leading zeroes and rejects non-string or short codes', () => {
    expect(totpEnrollmentConfirmSchema.parse({ token, code: '005924' }).code).toBe('005924')
    expect(totpEnrollmentConfirmSchema.safeParse({ token, code: 5924 }).success).toBe(false)
    expect(totpEnrollmentConfirmSchema.safeParse({ token, code: '5924' }).success).toBe(false)
  })
})
