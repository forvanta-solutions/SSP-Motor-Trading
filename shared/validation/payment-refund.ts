import { z } from 'zod'
import { positiveLkrAmountSchema } from './lkr-amount'

export const refundPaymentReferenceSchema = z.string().trim().toUpperCase().regex(/^PAY-[1-9]\d{3}-(?!000000)\d{6}$/)

export const authorizePaymentRefundSchema = z.strictObject({
  submissionId: z.uuid(),
  paymentReference: refundPaymentReferenceSchema,
  amount: positiveLkrAmountSchema,
  reason: z.string().trim().min(1).max(500),
}).transform(({ amount, ...details }) => ({ ...details, amountMinor: amount }))

export const recordRefundExecutionSchema = z.strictObject({
  method: z.enum(['cash', 'bank_transfer', 'cheque']),
  executionDate: z.iso.date(),
  transactionReference: z.string().trim().max(150).transform(value => value || null).nullish(),
})

export const decidePaymentRefundSchema = z.strictObject({
  decision: z.enum(['cancel', 'verify', 'reject']),
  reason: z.string().trim().min(1).max(500),
})
