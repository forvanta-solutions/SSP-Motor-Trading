import { z } from 'zod'

export const createCompanyStockImportSchema = z.strictObject({
  type: z.literal('company_stock'),
  vehicleRequirements: z.string().trim().min(1).max(2000),
})

export const companyStockImportListStatuses = ['draft', 'confirmed'] as const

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
