import { describe, expect, it } from 'vitest'
import { companyStockImportListSchema, createCompanyStockImportSchema, decideImportOrderSchema, recordImportPurchaseSchema } from '../../shared/validation/vehicle-import'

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
    expect(companyStockImportListSchema.parse({})).toEqual({ page: 1, search: '', status: 'draft', type: 'company_stock' })
    expect(companyStockImportListSchema.parse({ page: '2', search: ' imp-2026 ', status: 'confirmed' }))
      .toEqual({ page: 2, search: 'IMP-2026', status: 'confirmed', type: 'company_stock' })
  })

  it.each([{ page: '0' }, { page: '1.5' }, { page: '100001' }, { page: ['1', '2'] }])('rejects invalid page input %j', (query) => {
    expect(companyStockImportListSchema.safeParse(query).success).toBe(false)
  })

  it('rejects an unsupported status', () => {
    expect(companyStockImportListSchema.safeParse({ status: 'shipped' }).success).toBe(false)
  })

  it('accepts the completed status for released imports', () => {
    expect(companyStockImportListSchema.parse({ status: 'completed' }).status).toBe('completed')
  })

  it('includes purchased customer orders and reserves the completed filter for company stock', () => {
    expect(companyStockImportListSchema.parse({ type: 'customer_specific' }).status).toBe('draft')
    expect(companyStockImportListSchema.safeParse({ type: 'customer_specific', status: 'confirmed' }).success).toBe(true)
    expect(companyStockImportListSchema.safeParse({ type: 'customer_specific', status: 'purchased' }).success).toBe(true)
    expect(companyStockImportListSchema.safeParse({ type: 'customer_specific', status: 'completed' }).success).toBe(false)
  })

  it.each(['company_stock', 'customer_specific'])('accepts cancelled history for %s imports', (type) => {
    expect(companyStockImportListSchema.parse({ type, status: 'cancelled' }).status).toBe('cancelled')
  })
})

describe('company-stock purchase validation', () => {
  const purchase = {
    version: 2,
    purchaseDate: '2026-12-10',
    vehicle: {
      branchId: '00000000-0000-4000-8000-000000000001',
      make: ' Toyota ',
      model: ' Corolla ',
    },
  }

  it('accepts a purchase date and normalizes vehicle identity', () => {
    expect(recordImportPurchaseSchema.parse(purchase).vehicle)
      .toMatchObject({ make: 'Toyota', model: 'Corolla' })
  })

  it('rejects impossible dates and acquisition-cost fields', () => {
    expect(recordImportPurchaseSchema.safeParse({ ...purchase, purchaseDate: '2026-02-30' }).success).toBe(false)
    expect(recordImportPurchaseSchema.safeParse({ ...purchase, acquisitionCost: 100 }).success).toBe(false)
  })
})

describe('import order decision validation', () => {
  it('accepts both decisions and trims the reason', () => {
    for (const decision of ['approve', 'reject']) {
      expect(decideImportOrderSchema.parse({ version: 1, decision, reason: ' Reviewed ' }))
        .toEqual({ version: 1, decision, reason: 'Reviewed' })
    }
  })

  it.each([
    { decision: 'approve', reason: 'Reviewed' },
    { version: 0, decision: 'approve', reason: 'Reviewed' },
    { version: 1, decision: 'confirm', reason: 'Reviewed' },
    { version: 1, decision: 'reject', reason: '   ' },
  ])('rejects an invalid order decision %j', (input) => {
    expect(decideImportOrderSchema.safeParse(input).success).toBe(false)
  })
})
