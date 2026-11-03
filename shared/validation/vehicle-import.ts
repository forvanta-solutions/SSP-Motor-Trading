import { z } from 'zod'

export const createCompanyStockImportSchema = z.strictObject({
  type: z.literal('company_stock'),
  vehicleRequirements: z.string().trim().min(1).max(2000),
})

export const companyStockImportListSchema = z.object({
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
  search: z.string().trim().max(32).transform(value => value.toUpperCase()).default(''),
})
