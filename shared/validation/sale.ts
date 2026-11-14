import { z } from 'zod'
import { defaultDownPaymentLkr } from '../money/lkr'
import { positiveLkrAmountSchema } from './lkr-amount'

export const createDirectSaleDraftSchema = z.strictObject({
  customerId: z.uuid(),
  vehicleId: z.uuid(),
  representativeId: z.uuid().nullish(),
  sellingPrice: positiveLkrAmountSchema,
  downPayment: positiveLkrAmountSchema.prefault(defaultDownPaymentLkr),
  finalSettlementSource: z.enum(['customer', 'finance_company', 'both']),
}).refine(input => input.downPayment <= input.sellingPrice, {
  path: ['downPayment'],
  message: 'Enter a down payment within the selling price.',
}).transform(({ sellingPrice, downPayment, ...details }) => ({
  ...details,
  sellingPriceMinor: sellingPrice,
  downPaymentMinor: downPayment,
}))

export const cancelSaleDraftSchema = z.strictObject({
  reason: z.string().trim().min(1).max(500),
})
