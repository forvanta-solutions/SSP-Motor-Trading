import { z } from 'zod'
import { positiveLkrAmountSchema } from './lkr-amount'

export const vehiclePriceSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  amount: positiveLkrAmountSchema,
  reason: z.string().trim().min(1).max(500),
})
