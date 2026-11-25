import { z } from 'zod'
import { defaultDownPaymentLkr } from '../money/lkr'
import { positiveLkrAmountSchema } from './lkr-amount'
import { vehicleIdentitySchema } from './vehicle-identity'

export const createCompanyStockImportSchema = z.strictObject({
  type: z.literal('company_stock'),
  vehicleRequirements: z.string().trim().min(1).max(2000),
})

export const defaultImportDownPaymentLkr = defaultDownPaymentLkr

export const createCustomerImportSchema = createCompanyStockImportSchema.extend({
  type: z.literal('customer_specific'),
  customerId: z.uuid(),
  priceBasis: z.enum(['fixed', 'estimated']),
  sellingPrice: positiveLkrAmountSchema,
  advance: positiveLkrAmountSchema,
  downPayment: positiveLkrAmountSchema.prefault(defaultImportDownPaymentLkr),
  downPaymentTiming: z.string().trim().min(1).max(500),
  finalSettlementSource: z.enum(['customer', 'finance_company', 'both']),
}).refine(input => input.downPayment <= input.sellingPrice - input.advance, {
  path: ['downPayment'],
  message: 'The advance and down payment must fit within the selling price. Enter a lower down payment if needed.',
}).transform(({ sellingPrice, advance, downPayment, ...details }) => ({
  ...details,
  sellingPriceMinor: sellingPrice,
  advanceMinor: advance,
  downPaymentMinor: downPayment,
  finalBalanceMinor: sellingPrice - advance - downPayment,
}))

export const companyStockImportListStatuses = ['draft', 'confirmed', 'purchased', 'completed', 'cancelled'] as const

export const companyStockImportListSchema = z.object({
  type: z.enum(['company_stock', 'customer_specific']).default('company_stock'),
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
  search: z.string().trim().max(32).transform(value => value.toUpperCase()).default(''),
  status: z.enum(companyStockImportListStatuses).default('draft'),
}).refine(input => input.type === 'company_stock' || input.status !== 'completed', {
  path: ['status'],
  message: 'Select draft, confirmed, purchased, or cancelled for customer-specific imports.',
})

export const decideImportOrderSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  decision: z.enum(['approve', 'reject']),
  reason: z.string().trim().min(1).max(500),
})

export const recordImportPurchaseSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  purchaseDate: z.iso.date(),
  vehicle: vehicleIdentitySchema.pick({
    branchId: true,
    make: true,
    model: true,
    grade: true,
    chassis: true,
    manufactureYear: true,
  }),
})

export const decideImportBillOfLadingSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  decision: z.enum(['approve', 'reject']),
  decisionDate: z.iso.date(),
  notes: z.string().trim().max(500).transform(value => value || null).nullish(),
})

export const recordImportShipmentSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  method: z.enum(['roro', 'container']),
  shipmentDate: z.iso.date(),
  notes: z.string().trim().max(500).transform(value => value || null).nullish(),
})

export const recordSriLankaArrivalSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  arrivalDate: z.iso.date(),
  notes: z.string().trim().max(500).transform(value => value || null).nullish(),
})

export const recordCustomsClearanceSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  clearanceDate: z.iso.date(),
  notes: z.string().trim().max(500).transform(value => value || null).nullish(),
})

export const releaseImportSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  reason: z.string().trim().min(1).max(500),
})

export const releaseCompanyStockImportSchema = releaseImportSchema

export const approveCustomerImportFinalPriceSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  amount: positiveLkrAmountSchema,
  reason: z.string().trim().min(1).max(500),
})

export const changeImportHoldSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  action: z.enum(['hold', 'resume']),
  reason: z.string().trim().min(1).max(500),
})

export const cancelImportSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  reason: z.string().trim().min(1).max(500),
})

export const revokeImportTrackingSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  reason: z.string().trim().min(1).max(500),
})
