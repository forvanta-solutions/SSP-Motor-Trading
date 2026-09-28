import { z } from 'zod'

export const invitationActivationSchema = z.strictObject({
  token: z.string().regex(/^[0-9a-f]{64}$/),
  password: z.string().min(1).max(128),
  confirmation: z.string().min(1).max(128),
}).refine(
  input => input.password === input.confirmation,
  { path: ['confirmation'], message: 'Passwords must match.' },
)
