import { expect, it } from 'vitest'
import { z } from 'zod'
import { createValidationError } from '../../server/utils/validation-error'

it('returns only explicitly approved field messages', () => {
  const privateValue = 'synthetic-secret'
  const result = z.strictObject({
    phone: z.string().min(1),
    password: z.string().refine(() => false, privateValue),
  }).safeParse({ phone: '', password: privateValue, [privateValue]: true })
  if (result.success) throw new Error('Expected invalid input')

  const error = createValidationError(result.error, { phone: 'Enter a phone number.' })

  expect(error.statusCode).toBe(400)
  expect(error.data).toEqual({
    code: 'VALIDATION_FAILED',
    message: 'Check the submitted fields and try again.',
    fieldErrors: { phone: 'Enter a phone number.' },
    correlationId: expect.any(String),
  })
  expect(JSON.stringify(error.data)).not.toContain(privateValue)
})
