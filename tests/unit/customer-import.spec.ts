import { describe, expect, it } from 'vitest'
import { createCustomerImportSchema } from '../../shared/validation/vehicle-import'

const draft = {
  type: 'customer_specific',
  customerId: '00000000-0000-4000-8000-000000000001',
  vehicleRequirements: 'Hybrid SUV',
  priceBasis: 'estimated',
  sellingPrice: '50000000.50',
  advance: '5000000.25',
  downPaymentTiming: 'On arrival at the branch',
  finalSettlementSource: 'both',
}

describe('customer-specific import draft validation', () => {
  it('keeps the advance separate from the default down payment and calculates the planned balance', () => {
    expect(createCustomerImportSchema.parse(draft)).toMatchObject({
      sellingPriceMinor: 5_000_000_050,
      advanceMinor: 500_000_025,
      downPaymentMinor: 3_500_000_000,
      finalBalanceMinor: 1_000_000_025,
      finalSettlementSource: 'both',
    })
  })

  it('requires a lower down payment if the default plus advance exceeds the price', () => {
    const cheaperDraft = { ...draft, priceBasis: 'fixed', sellingPrice: '40000000' }
    expect(createCustomerImportSchema.safeParse(cheaperDraft).success).toBe(false)
    expect(createCustomerImportSchema.parse({ ...cheaperDraft, downPayment: '34999999.75' }).finalBalanceMinor).toBe(0)
  })

  it.each([
    { sellingPrice: '32000000' },
    { advance: '0' },
    { downPayment: '0' },
    { downPayment: '10.001' },
    { customerId: 'missing-uuid' },
    { downPaymentTiming: ' ' },
    { finalSettlementSource: 'invalid' },
  ])('rejects an invalid draft %j', (override) => {
    expect(createCustomerImportSchema.safeParse({ ...draft, ...override }).success).toBe(false)
  })
})
