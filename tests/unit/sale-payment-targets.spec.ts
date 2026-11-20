import { expect, it } from 'vitest'
import { salePaymentTargets } from '../../server/services/sales/sale-payment-targets'

it('credits a transferred import advance without reducing the down payment target', () => {
  expect(salePaymentTargets({ sellingPriceMinor: 5_000_000_000, advanceMinor: 50_000_000, downPaymentMinor: 3_500_000_000 }, 50_000_000))
    .toEqual({
      advance: { targetMinor: 50_000_000, transferredMinor: 50_000_000 },
      downPayment: { targetMinor: 3_500_000_000 },
      finalBalance: { targetMinor: 1_450_000_000 },
    })
})

it('allows a local down payment to satisfy the full selling price in exact minor units', () => {
  expect(salePaymentTargets({ sellingPriceMinor: 1_105_000_001, advanceMinor: 0, downPaymentMinor: 1_105_000_001 }, 0))
    .toEqual({
      advance: { targetMinor: 0, transferredMinor: 0 },
      downPayment: { targetMinor: 1_105_000_001 },
      finalBalance: { targetMinor: 0 },
    })
})
