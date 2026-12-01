import { z } from 'zod'

export const commissionBracketSchema = z.strictObject({
  minPriceMinor: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  maxPriceMinor: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER).nullable(),
  ratePartsPerMillion: z.number().int().min(0).max(1_000_000),
})

export const commissionPolicySchema = z.strictObject({
  effectiveDate: z.iso.date(),
  brackets: z.array(commissionBracketSchema).min(1).max(50),
}).superRefine((input, context) => {
  let nextMinimum = 1
  for (const [index, bracket] of input.brackets.entries()) {
    if (bracket.minPriceMinor !== nextMinimum) {
      context.addIssue({ code: 'custom', path: ['brackets', index, 'minPriceMinor'], message: 'Brackets must cover every price without gaps or overlaps.' })
    }
    if (bracket.maxPriceMinor === null) {
      if (index !== input.brackets.length - 1) {
        context.addIssue({ code: 'custom', path: ['brackets', index, 'maxPriceMinor'], message: 'Only the last bracket may have no upper limit.' })
      }
    } else if (bracket.maxPriceMinor < bracket.minPriceMinor || bracket.maxPriceMinor === Number.MAX_SAFE_INTEGER) {
      context.addIssue({ code: 'custom', path: ['brackets', index, 'maxPriceMinor'], message: 'Enter an upper price above the lower price.' })
    } else {
      nextMinimum = bracket.maxPriceMinor + 1
    }
  }
  if (input.brackets.at(-1)?.maxPriceMinor !== null) {
    context.addIssue({ code: 'custom', path: ['brackets'], message: 'The final bracket must have no upper limit.' })
  }
})

export type CommissionBracket = z.output<typeof commissionBracketSchema>
export type CommissionPolicyInput = z.output<typeof commissionPolicySchema>
