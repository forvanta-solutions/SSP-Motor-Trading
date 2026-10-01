import { z } from 'zod'

export const passwordResetEmailSchema = z.string().trim().pipe(z.email().max(254))

export const passwordResetRequestSchema = z.strictObject({
  email: passwordResetEmailSchema,
})
