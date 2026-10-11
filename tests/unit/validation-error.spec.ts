import { expect, it, vi } from 'vitest'
import { z } from 'zod'
import { createValidationError } from '../../server/utils/validation-error'

it('returns only explicitly approved field messages', () => {
  const privateValue = 'synthetic-secret'
  const result = z.strictObject({
    phone: z.string().min(1),
    password: z.string().refine(() => false, privateValue),
  }).safeParse({ phone: '', password: privateValue, [privateValue]: true })
  if (result.success) throw new Error('Expected invalid input')

  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    const error = createValidationError('profile.changePhone', result.error, { phone: 'Enter a phone number.' })

    expect(error.statusCode).toBe(400)
    expect(error.data).toEqual({
      code: 'VALIDATION_FAILED',
      message: 'Check the submitted fields and try again.',
      fieldErrors: { phone: 'Enter a phone number.' },
      correlationId: expect.any(String),
    })
    expect(warn).toHaveBeenCalledExactlyOnceWith('Request validation failed', {
      operation: 'profile.changePhone',
      code: 'VALIDATION_FAILED',
      correlationId: error.data.correlationId,
    })
    expect(JSON.stringify(error.data)).not.toContain(privateValue)
  } finally {
    warn.mockRestore()
  }
})
