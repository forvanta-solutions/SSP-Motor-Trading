import { z } from 'zod'

export const commissionRecoverySchema = z.strictObject({
  amountMinor: z.number().int().positive().safe(),
  reason: z.string().trim().min(1).max(500),
})
