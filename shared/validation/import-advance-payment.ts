import { z } from 'zod'
import { formatColomboDateInput } from '../time/colombo'
import { positiveLkrAmountSchema } from './lkr-amount'

const optionalNote = z.string().trim().max(500).transform(value => value || null).nullish()

export const decideCashImportAdvanceSchema = z.strictObject({
  decision: z.enum(['verify', 'reject']),
  reason: z.string().trim().min(1).max(500),
})

export const importAdvanceLookupSchema = z.object({
  reference: z.string().trim().toUpperCase().regex(/^IMP-[1-9]\d{3}-\d{6}$/),
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
})

export function createCashImportAdvanceSchema(now = Date.now()) {
  const today = formatColomboDateInput(now)

  return z.strictObject({
    submissionId: z.uuid(),
    stage: z.literal('advance'),
    payer: z.literal('customer'),
    method: z.literal('cash'),
    amount: positiveLkrAmountSchema,
    paymentDate: z.iso.date(),
    backdateReason: optionalNote,
    transactionReference: z.string().trim().max(150).transform(value => value || null).nullish(),
    notes: optionalNote,
  }).superRefine((payment, context) => {
    if (payment.paymentDate > today) {
      context.addIssue({ code: 'custom', path: ['paymentDate'], message: 'Payment date cannot be in the future.' })
    }
    if (payment.paymentDate < today && !payment.backdateReason) {
      context.addIssue({ code: 'custom', path: ['backdateReason'], message: 'Enter a reason for recording a past payment date.' })
    }
  }).transform(({ amount, ...payment }) => ({ ...payment, amountMinor: amount }))
}
