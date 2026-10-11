import { createError } from 'h3'
import type { ZodError } from 'zod'

export function createValidationError(error: ZodError, safeMessages: Record<string, string>) {
  const fieldErrors = Object.fromEntries(Object.entries(safeMessages).filter(([field]) =>
    error.issues.some(issue => issue.path[0] === field),
  ))

  return createError({
    statusCode: 400,
    statusMessage: 'Invalid request',
    data: {
      code: 'VALIDATION_FAILED',
      message: 'Check the submitted fields and try again.',
      fieldErrors,
      correlationId: crypto.randomUUID(),
    },
  })
}
