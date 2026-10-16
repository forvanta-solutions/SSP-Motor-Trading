import { z } from 'zod'
import { parseLkrMinorUnits } from '../money/lkr'

export const vehiclePriceSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  amount: z.string().transform((value, context) => {
    const amount = parseLkrMinorUnits(value)
    if (amount === null || amount === 0) {
      context.addIssue({ code: 'custom', message: 'Enter a positive LKR amount with up to two decimal places.' })
      return z.NEVER
    }

    return amount
  }),
  reason: z.string().trim().min(1).max(500),
})
