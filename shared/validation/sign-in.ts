import { z } from 'zod'

export const signInSchema = z.strictObject({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(128),
  totpCode: z.string().regex(/^[0-9]{6}$/).optional(),
})
