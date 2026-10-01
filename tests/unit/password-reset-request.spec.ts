import { describe, expect, it } from 'vitest'
import { passwordResetRequestSchema } from '../../shared/validation/password-reset-request'

describe('password reset request validation', () => {
  it('trims surrounding whitespace from an email address', () => {
    expect(passwordResetRequestSchema.parse({ email: ' staff@example.test ' }))
      .toEqual({ email: 'staff@example.test' })
  })

  it('rejects an invalid email address or a supplied account ID', () => {
    expect(passwordResetRequestSchema.safeParse({ email: 'invalid' }).success).toBe(false)
    expect(passwordResetRequestSchema.safeParse({
      email: 'staff@example.test',
      userId: 'another-account',
    }).success).toBe(false)
  })
})
