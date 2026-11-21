import { z } from 'zod'
import { formatColomboDateInput } from '../time/colombo'
import { positiveLkrAmountSchema } from './lkr-amount'

const optionalNote = z.string().trim().max(500).transform(value => value || null).nullish()
const payerName = z.string().trim().min(1).max(150).nullish()

export const decideSalePaymentSchema = z.strictObject({
  decision: z.enum(['verify', 'reject']),
  reason: z.string().trim().min(1).max(500),
  chequeClearedDate: z.iso.date().optional(),
}).refine(input => input.decision === 'verify' || input.chequeClearedDate === undefined, {
  path: ['chequeClearedDate'],
  message: 'Only verification can record cheque clearance.',
})

function createSalePaymentSchema<Method extends 'cash' | 'bank_transfer' | 'cheque'>(method: z.ZodType<Method>, now: number) {
  const today = formatColomboDateInput(now)
  return z.strictObject({
    submissionId: z.uuid(),
    stage: z.enum(['down_payment', 'final_balance']),
    payer: z.enum(['customer', 'finance_company']),
    payerName,
    method,
    amount: positiveLkrAmountSchema,
    paymentDate: z.iso.date(),
    backdateReason: optionalNote,
    transactionReference: z.string().trim().max(150).transform(value => value || null).nullish(),
    notes: optionalNote,
  }).superRefine((payment, context) => {
    if (payment.stage === 'down_payment' && payment.payer !== 'customer') {
      context.addIssue({ code: 'custom', path: ['payer'], message: 'Only the customer can pay the down payment.' })
    }
    if (payment.payer === 'finance_company' && !payment.payerName) {
      context.addIssue({ code: 'custom', path: ['payerName'], message: 'Enter the finance company name.' })
    }
    if (payment.paymentDate > today) {
      context.addIssue({ code: 'custom', path: ['paymentDate'], message: 'Payment date cannot be in the future.' })
    }
    if (payment.paymentDate < today && !payment.backdateReason) {
      context.addIssue({ code: 'custom', path: ['backdateReason'], message: 'Enter a reason for recording a past payment date.' })
    }
  }).transform(({ amount, ...payment }) => ({ ...payment, amountMinor: amount }))
}

export function createCashSalePaymentSchema(now = Date.now()) {
  return createSalePaymentSchema(z.literal('cash'), now)
}

export function createNonCashSalePaymentSchema(now = Date.now()) {
  return createSalePaymentSchema(z.enum(['bank_transfer', 'cheque']), now)
}
