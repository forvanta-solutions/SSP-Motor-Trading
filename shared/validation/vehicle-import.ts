import { z } from 'zod'
import { vehicleIdentitySchema } from './vehicle-identity'

export const createCompanyStockImportSchema = z.strictObject({
  type: z.literal('company_stock'),
  vehicleRequirements: z.string().trim().min(1).max(2000),
})

export const companyStockImportListStatuses = ['draft', 'confirmed', 'purchased', 'completed'] as const

export const companyStockImportListSchema = z.object({
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
  search: z.string().trim().max(32).transform(value => value.toUpperCase()).default(''),
  status: z.enum(companyStockImportListStatuses).default('draft'),
})

export const decideImportOrderSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  decision: z.enum(['approve', 'reject']),
  reason: z.string().trim().min(1).max(500),
})

export const recordCompanyStockPurchaseSchema = z.strictObject({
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

export const releaseCompanyStockImportSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  reason: z.string().trim().min(1).max(500),
})
