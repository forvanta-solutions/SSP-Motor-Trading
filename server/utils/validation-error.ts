import { createError } from 'h3'
import type { ZodError } from 'zod'

export function createValidationError(operation: string, error: ZodError, safeMessages: Record<string, string>) {
  const fieldErrors = Object.fromEntries(Object.entries(safeMessages).filter(([field]) =>
    error.issues.some(issue => issue.path[0] === field),
  ))
  const code = 'VALIDATION_FAILED'
  const correlationId = crypto.randomUUID()

  // The operation is a server-defined label. Keep request data and Zod issues out of logs.
  console.warn('Request validation failed', { operation, code, correlationId })

  return createError({
    statusCode: 400,
    statusMessage: 'Invalid request',
    data: {
      code,
      message: 'Check the submitted fields and try again.',
      fieldErrors,
      correlationId,
    },
  })
}
