import { z } from 'zod'
import { defaultDownPaymentLkr } from '../money/lkr'
import { positiveLkrAmountSchema } from './lkr-amount'

export const saleDraftLifetimeMs = 24 * 60 * 60 * 1000

const salePaymentFields = {
  downPayment: positiveLkrAmountSchema.prefault(defaultDownPaymentLkr),
  finalSettlementSource: z.enum(['customer', 'finance_company', 'both']),
}

export const convertReservationToSaleSchema = z.strictObject({
  ...salePaymentFields,
  expectedApprovedPriceId: z.uuid().optional(),
})
  .transform(({ downPayment, ...details }) => ({ ...details, downPaymentMinor: downPayment }))

export const createDirectSaleDraftSchema = z.strictObject({
  customerId: z.uuid(),
  vehicleId: z.uuid(),
  representativeId: z.uuid().nullish(),
  sellingPrice: positiveLkrAmountSchema,
  ...salePaymentFields,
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

export const requestSalePriceRevisionSchema = z.strictObject({
  invoiceVersion: z.number().int().positive(),
  sellingPrice: positiveLkrAmountSchema,
  downPayment: positiveLkrAmountSchema,
  finalSettlementSource: salePaymentFields.finalSettlementSource,
  reason: z.string().trim().min(1).max(500),
}).refine(input => input.downPayment <= input.sellingPrice, {
  path: ['downPayment'],
  message: 'Enter a down payment within the proposed selling price.',
}).transform(({ sellingPrice, downPayment, ...details }) => ({
  ...details, sellingPriceMinor: sellingPrice, downPaymentMinor: downPayment,
}))

export const decideSaleDraftSchema = z.strictObject({
  version: z.number().int().positive(),
  kind: z.enum(['manager_draft', 'negotiated_price']),
  decision: z.enum(['approve', 'reject']),
  reason: z.string().trim().min(1).max(500),
})

export const approveImportPaymentTransferSchema = z.strictObject({
  version: z.number().int().positive(),
  paymentIds: z.array(z.uuid()).min(1).max(50).refine(ids => new Set(ids).size === ids.length, {
    message: 'Select each payment once.',
  }),
  reason: z.string().trim().min(1).max(500),
})

export const saleDraftListSchema = z.object({
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
  search: z.string().trim().toUpperCase().max(32).default(''),
  status: z.enum(['all', 'draft', 'confirmed', 'completed', 'cancellation_pending', 'expired', 'cancelled']).default('all'),
})

export const linkedImportSaleLookupSchema = z.object({
  reference: z.string().trim().toUpperCase().regex(/^IMP-[1-9]\d{3}-\d{6}$/),
})
