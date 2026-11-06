import { z } from 'zod'
import { parseLkrMinorUnits } from '../money/lkr'

export const positiveLkrAmountSchema = z.string().transform((value, context) => {
  const amount = parseLkrMinorUnits(value)
  if (amount === null || amount === 0) {
    context.addIssue({ code: 'custom', message: 'Enter a positive LKR amount with up to two decimal places.' })
    return z.NEVER
  }

  return amount
})
