import { describe, expect, it } from 'vitest'
import { createQuotationDraftSchema, quotationHistoryQuerySchema, quotationListSchema } from '../../shared/validation/quotation'

const schema = createQuotationDraftSchema(Date.parse('2026-12-10T19:00:00Z'))
const common = {
  customerId: '00000000-0000-4000-8000-000000000001',
  quotedPrice: '50000000.25',
  validThrough: '2026-12-11',
  downPaymentTiming: 'Before delivery',
  finalSettlementSource: 'both',
}
const local = { ...common, type: 'local', vehicleId: '00000000-0000-4000-8000-000000000002', priceBasis: 'fixed' }
const imported = { ...common, type: 'import', vehicleRequirements: ' Hybrid SUV ', priceBasis: 'estimated', advance: '5000000.25' }

describe('quotation draft validation', () => {
  it('keeps the local offer valid through the selected Sri Lanka date and has no advance', () => {
    expect(schema.parse(local)).toMatchObject({
      advanceMinor: 0,
      downPaymentMinor: 3_500_000_000,
      finalBalanceMinor: 1_500_000_025,
      expiresAt: Date.parse('2026-12-11T18:30:00Z'),
    })
  })

  it('calculates the import advance and down payment as distinct targets', () => {
    expect(schema.parse(imported)).toMatchObject({
      vehicleRequirements: 'Hybrid SUV',
      advanceMinor: 500_000_025,
      downPaymentMinor: 3_500_000_000,
      finalBalanceMinor: 1_000_000_000,
    })
  })

  it.each([
    { ...local, validThrough: '2026-12-10' },
    { ...local, priceBasis: 'estimated' },
    { ...local, advance: '1.00' },
    { ...local, vehicleRequirements: 'Another vehicle' },
    { ...imported, advance: '0.00' },
    { ...imported, quotedPrice: '40000000.00' },
    { ...imported, vehicleId: local.vehicleId },
  ])('rejects an invalid draft %j', (input) => {
    expect(schema.safeParse(input).success).toBe(false)
  })
})

describe('quotation list filters', () => {
  it('defaults to page one and normalizes reference search', () => {
    expect(quotationListSchema.parse({ search: ' quo-2026 ' })).toEqual({ page: 1, search: 'QUO-2026', type: 'all', status: 'all' })
  })

  it('rejects invalid filters and repeated page parameters', () => {
    expect(quotationListSchema.safeParse({ type: 'other' }).success).toBe(false)
    expect(quotationListSchema.safeParse({ status: 'expired' }).success).toBe(true)
    expect(quotationListSchema.safeParse({ status: 'issued' }).success).toBe(false)
    expect(quotationListSchema.safeParse({ page: ['1', '2'] }).success).toBe(false)
  })
})

describe('quotation history query', () => {
  it('uses the latest revision by default and accepts a specific revision', () => {
    expect(quotationHistoryQuerySchema.parse({})).toEqual({ historyPage: 1 })
    expect(quotationHistoryQuerySchema.parse({ revision: '2', historyPage: '3' })).toEqual({ revision: 2, historyPage: 3 })
  })

  it('rejects invalid revision and page values', () => {
    expect(quotationHistoryQuerySchema.safeParse({ revision: '0' }).success).toBe(false)
    expect(quotationHistoryQuerySchema.safeParse({ historyPage: ['1', '2'] }).success).toBe(false)
  })
})
