import { z } from 'zod'
import { defaultDownPaymentLkr } from '../money/lkr'
import { formatColomboDateInput } from '../time/colombo'
import { positiveLkrAmountSchema } from './lkr-amount'

const optionalText = z.string().trim().max(2000).transform(value => value || null).nullish()
const commonQuotationSchema = z.strictObject({
  customerId: z.uuid(),
  quotedPrice: positiveLkrAmountSchema,
  validThrough: z.iso.date(),
  downPayment: positiveLkrAmountSchema.prefault(defaultDownPaymentLkr),
  downPaymentTiming: z.string().trim().min(1).max(500),
  finalSettlementSource: z.enum(['customer', 'finance_company', 'both']),
  warranty: optionalText,
  deliveryEstimate: optionalText,
  terms: optionalText,
})

export const quotationListSchema = z.object({
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
  search: z.string().trim().toUpperCase().max(32).default(''),
  type: z.enum(['all', 'local', 'import']).default('all'),
  status: z.enum(['all', 'draft', 'approved', 'rejected', 'expired', 'cancelled']).default('all'),
})

export const quotationHistoryQuerySchema = z.object({
  revision: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().positive()).optional(),
  historyPage: quotationListSchema.shape.page,
})

export const decideQuotationSchema = z.strictObject({
  revision: z.number().int().positive(),
  decision: z.enum(['approve', 'reject']),
  reason: z.string().trim().min(1).max(500),
})

export const cancelQuotationSchema = decideQuotationSchema.omit({ decision: true })

export function createQuotationDraftSchema(now = Date.now()) {
  const today = formatColomboDateInput(now)
  return z.discriminatedUnion('type', [
    commonQuotationSchema.extend({
      type: z.literal('local'),
      vehicleId: z.uuid(),
      priceBasis: z.literal('fixed'),
    }),
    commonQuotationSchema.extend({
      type: z.literal('import'),
      vehicleRequirements: z.string().trim().min(1).max(2000),
      priceBasis: z.enum(['fixed', 'estimated']),
      advance: positiveLkrAmountSchema,
    }),
  ]).superRefine((quote, context) => {
    if (quote.validThrough < today) {
      context.addIssue({ code: 'custom', path: ['validThrough'], message: 'Choose today or a future Sri Lanka date.' })
    }
    const advance = quote.type === 'import' ? quote.advance : 0
    if (quote.downPayment > quote.quotedPrice - advance) {
      context.addIssue({
        code: 'custom', path: ['downPayment'],
        message: 'Enter a down payment that fits within the quoted price after any advance.',
      })
    }
  }).transform(({ quotedPrice, downPayment, ...details }) => {
    const amountsAndExpiry = {
      quotedPriceMinor: quotedPrice,
      downPaymentMinor: downPayment,
      expiresAt: Date.parse(`${details.validThrough}T00:00:00+05:30`) + 24 * 60 * 60 * 1000,
    }
    if (details.type === 'import') {
      const { advance, ...importQuote } = details
      return { ...importQuote, ...amountsAndExpiry, advanceMinor: advance, finalBalanceMinor: quotedPrice - advance - downPayment }
    }
    return { ...details, ...amountsAndExpiry, advanceMinor: 0, finalBalanceMinor: quotedPrice - downPayment }
  })
}
