import { z } from 'zod'

export const recordCommissionPayoutSchema = z.strictObject({
  method: z.enum(['cash', 'bank_transfer', 'cheque']),
  paymentDate: z.iso.date(),
  transactionReference: z.string().trim().max(150).nullish(),
})

export const decideCommissionPayoutSchema = z.strictObject({
  decision: z.enum(['verify', 'reject']),
  reason: z.string().trim().min(1).max(500),
})
