import { z } from 'zod'

export const minimumPasswordLength = 15

export function hasMinimumPasswordLength(password: string): boolean {
  return Array.from(password).length >= minimumPasswordLength
}

export const passwordLinkSchema = z.strictObject({
  token: z.string().regex(/^[0-9a-f]{64}$/),
  password: z.string().min(1).max(128),
  confirmation: z.string().min(1).max(128),
}).refine(
  input => input.password === input.confirmation,
  { path: ['confirmation'], message: 'Passwords must match.' },
)
