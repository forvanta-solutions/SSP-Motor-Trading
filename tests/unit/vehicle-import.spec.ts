import { describe, expect, it } from 'vitest'
import { companyStockImportListSchema, createCompanyStockImportSchema } from '../../shared/validation/vehicle-import'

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

describe('company-stock import list validation', () => {
  it('defaults to the first page and normalizes reference searches', () => {
    expect(companyStockImportListSchema.parse({})).toEqual({ page: 1, search: '' })
    expect(companyStockImportListSchema.parse({ page: '2', search: ' imp-2026 ' }))
      .toEqual({ page: 2, search: 'IMP-2026' })
  })

  it.each([{ page: '0' }, { page: '1.5' }, { page: '100001' }, { page: ['1', '2'] }])('rejects invalid page input %j', (query) => {
    expect(companyStockImportListSchema.safeParse(query).success).toBe(false)
  })
})
