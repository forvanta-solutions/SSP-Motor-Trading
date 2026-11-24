import { z } from 'zod'
import { paymentReferenceSchema } from './payment-reference'

export const recordPaymentDescriptionCorrectionSchema = z.strictObject({
  submissionId: z.uuid(),
  paymentReference: paymentReferenceSchema,
  correctedDescription: z.string().trim().min(1).max(500),
  reason: z.string().trim().min(1).max(500),
})
