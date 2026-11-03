import { describe, expect, it } from 'vitest'
import { createCompanyStockImportSchema } from '../../shared/validation/vehicle-import'

describe('company-stock import draft validation', () => {
  it('trims vehicle requirements', () => {
    expect(createCompanyStockImportSchema.parse({
      type: 'company_stock',
      vehicleRequirements: ' Hybrid SUV ',
    })).toEqual({ type: 'company_stock', vehicleRequirements: 'Hybrid SUV' })
  })

  it.each([
    { type: 'company_stock', vehicleRequirements: '   ' },
    { type: 'company_stock', vehicleRequirements: 'x'.repeat(2001) },
    { type: 'company_stock', vehicleRequirements: 'Hybrid SUV', customerId: 'customer' },
    { type: 'customer_specific', vehicleRequirements: 'Hybrid SUV' },
  ])('rejects data outside the company-stock draft schema', (input) => {
    expect(createCompanyStockImportSchema.safeParse(input).success).toBe(false)
  })
})
