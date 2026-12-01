import { describe, expect, it } from 'vitest'
import { calculateCommissionMinor } from '../../shared/money/commission'

const brackets = [
  { minPriceMinor: 1, maxPriceMinor: 4_999_999_999, ratePartsPerMillion: 12_500 },
  { minPriceMinor: 5_000_000_000, maxPriceMinor: null, ratePartsPerMillion: 15_000 },
]

describe('flat commission calculations', () => {
  it('applies the selected rate to the whole price at the boundary', () => {
    expect(calculateCommissionMinor(4_999_999_999, brackets)).toBe(62_500_000)
    expect(calculateCommissionMinor(5_000_000_000, brackets)).toBe(75_000_000)
  })

  it('rounds exact minor-unit arithmetic without floating-point money', () => {
    expect(calculateCommissionMinor(101, [{ minPriceMinor: 1, maxPriceMinor: null, ratePartsPerMillion: 5_000 }])).toBe(1)
  })

  it('rejects uncovered prices and invalid rates', () => {
    expect(() => calculateCommissionMinor(0, brackets)).toThrow(RangeError)
    expect(() => calculateCommissionMinor(5_000_000_000, brackets.slice(0, 1))).toThrow(RangeError)
    expect(() => calculateCommissionMinor(100, [{ minPriceMinor: 1, maxPriceMinor: null, ratePartsPerMillion: 1_000_001 }])).toThrow(RangeError)
  })
})
