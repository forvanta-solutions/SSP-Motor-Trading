import { z } from 'zod'

export const createCompanyStockImportSchema = z.strictObject({
  type: z.literal('company_stock'),
  vehicleRequirements: z.string().trim().min(1).max(2000),
})
