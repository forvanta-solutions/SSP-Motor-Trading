import { z } from 'zod'

const enrollmentToken = z.string().regex(/^[0-9a-f]{64}$/)

export const totpEnrollmentChallengeSchema = z.strictObject({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(128),
})

export const totpEnrollmentStartSchema = z.strictObject({
  token: enrollmentToken,
})

export const totpEnrollmentConfirmSchema = z.strictObject({
  token: enrollmentToken,
  code: z.string().regex(/^[0-9]{6}$/),
})
