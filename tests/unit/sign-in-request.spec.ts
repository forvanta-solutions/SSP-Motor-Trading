import { describe, expect, it } from 'vitest'
import { signInSchema } from '../../shared/validation/sign-in'

const credentials = { username: 'test-admin', password: ' synthetic test password ' }

describe('sign-in request validation', () => {
  it('preserves credentials and accepts a code with leading zeros', () => {
    const input = { ...credentials, totpCode: '005924' }

    expect(signInSchema.parse(input)).toEqual(input)
    expect(signInSchema.parse(credentials)).toEqual(credentials)
  })

  it('rejects numeric codes, oversized passwords, and client-supplied roles', () => {
    expect(signInSchema.safeParse({ ...credentials, totpCode: 5924 }).success).toBe(false)
    expect(signInSchema.safeParse({ ...credentials, password: 'a'.repeat(129) }).success).toBe(false)
    expect(signInSchema.safeParse({ ...credentials, role: 'admin' }).success).toBe(false)
  })

  it('accepts one recovery code and rejects two second factors or a malformed code', () => {
    const recoveryCode = '01234567-89abcdef-01234567-89abcdef'

    expect(signInSchema.parse({ ...credentials, recoveryCode }).recoveryCode).toBe(recoveryCode)
    expect(signInSchema.safeParse({ ...credentials, recoveryCode, totpCode: '005924' }).success)
      .toBe(false)
    expect(signInSchema.safeParse({ ...credentials, recoveryCode: 'invalid' }).success).toBe(false)
  })
})
