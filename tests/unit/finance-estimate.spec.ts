import { describe, expect, it } from 'vitest'
import { estimateMonthlyPayment } from '../../shared/finance/estimate'

describe('finance estimate', () => {
  it('matches the v1 per-100k calculation in integer cents', () => {
    const result = estimateMonthlyPayment('8,500,000', '2500000', '2483.00')
    expect(result).toEqual({
      ok: true,
      priceMinor: 850_000_000,
      downPaymentMinor: 250_000_000,
      financedMinor: 600_000_000,
      monthlyMinor: 14_898_000,
    })
  })

  it('rounds half up to the cent', () => {
    const result = estimateMonthlyPayment('100000.50', '', '3575.84')
    expect(result.ok && result.monthlyMinor).toBe(357_586)
  })

  it('rejects invalid prices and down payments', () => {
    expect(estimateMonthlyPayment('0', '', '2483').ok).toBe(false)
    expect(estimateMonthlyPayment('-5', '', '2483').ok).toBe(false)
    expect(estimateMonthlyPayment('1000', '2000', '2483').ok).toBe(false)
    expect(estimateMonthlyPayment('1000', '1000', '2483').ok).toBe(false)
  })
})
