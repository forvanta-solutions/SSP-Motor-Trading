import { z } from 'zod'

export const recordCommissionRecoveryRepaymentSchema = z.strictObject({
  amountMinor: z.number().int().positive().safe(),
  method: z.enum(['cash', 'bank_transfer', 'cheque']),
  receivedDate: z.iso.date(),
  chequeClearedDate: z.iso.date().nullish(),
  transactionReference: z.string().trim().max(150).nullish(),
}).refine(input => input.method !== 'cheque' || !!input.chequeClearedDate, {
  path: ['chequeClearedDate'], message: 'Enter the cheque clearance date.',
}).refine(input => !input.chequeClearedDate || input.chequeClearedDate >= input.receivedDate, {
  path: ['chequeClearedDate'], message: 'Cheque clearance cannot precede receipt.',
})

export const decideCommissionRecoveryRepaymentSchema = z.strictObject({
  decision: z.enum(['verify', 'reject']),
  reason: z.string().trim().min(1).max(500),
})
