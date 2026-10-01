import { describe, expect, it } from 'vitest'
import { invitationActivationSchema } from '../../shared/validation/invitation-activation'
import { hasMinimumPasswordLength } from '../../shared/validation/password-link'

describe('invitation activation request', () => {
  const request = {
    token: 'a'.repeat(64),
    password: ' synthetic test password ',
    confirmation: ' synthetic test password ',
  }

  it('preserves the password exactly as entered', () => {
    expect(invitationActivationSchema.parse(request)).toEqual(request)
  })

  it('rejects a malformed token', () => {
    expect(invitationActivationSchema.safeParse({ ...request, token: 'invalid' }).success)
      .toBe(false)
  })

  it('rejects mismatched confirmation', () => {
    expect(invitationActivationSchema.safeParse({ ...request, confirmation: 'different' }).success)
      .toBe(false)
  })

  it('rejects oversized passwords and unexpected account fields', () => {
    const password = 'a'.repeat(129)

    expect(invitationActivationSchema.safeParse({ ...request, password, confirmation: password }).success)
      .toBe(false)
    expect(invitationActivationSchema.safeParse({ ...request, role: 'admin' }).success)
      .toBe(false)
  })

  it('counts Unicode code points for the activation and reset password minimum', () => {
    expect(hasMinimumPasswordLength('𐐀'.repeat(14))).toBe(false)
    expect(hasMinimumPasswordLength('𐐀'.repeat(15))).toBe(true)
  })
})
