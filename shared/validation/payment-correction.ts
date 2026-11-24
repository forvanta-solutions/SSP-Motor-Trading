import { z } from 'zod'
import { positiveLkrAmountSchema } from './lkr-amount'
import { paymentReferenceSchema } from './payment-reference'

const recordPaymentDescriptionCorrectionSchema = z.strictObject({
  submissionId: z.uuid(),
  paymentReference: paymentReferenceSchema,
  correctedDescription: z.string().trim().min(1).max(500),
  reason: z.string().trim().min(1).max(500),
})

export const recordPaymentCorrectionSchema = z.union([
  recordPaymentDescriptionCorrectionSchema,
  z.strictObject({
    submissionId: z.uuid(),
    paymentReference: paymentReferenceSchema,
    kind: z.enum(['amount', 'reversal']),
    amount: positiveLkrAmountSchema,
    reason: z.string().trim().min(1).max(500),
  }).transform(({ amount, ...details }) => ({ ...details, amountDeltaMinor: -amount })),
])
