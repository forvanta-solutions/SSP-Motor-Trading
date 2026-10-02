import { z } from 'zod'

export const recoveryCodePattern = /^[0-9a-f]{8}(?:-[0-9a-f]{8}){3}$/i

export const signInSchema = z.strictObject({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(128),
  totpCode: z.string().regex(/^[0-9]{6}$/).optional(),
  recoveryCode: z.string().regex(recoveryCodePattern).optional(),
}).refine(
  input => input.totpCode === undefined || input.recoveryCode === undefined,
  { path: ['recoveryCode'], message: 'Use only one second-factor code.' },
)
