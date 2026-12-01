import { describe, expect, it } from 'vitest'
import { commissionPolicySchema } from '../../shared/validation/commission-policy'

const valid = {
  effectiveDate: '2026-12-14',
  brackets: [
    { minPriceMinor: 1, maxPriceMinor: 4_999_999_999, ratePartsPerMillion: 12_500 },
    { minPriceMinor: 5_000_000_000, maxPriceMinor: null, ratePartsPerMillion: 15_000 },
  ],
}

describe('commission policy brackets', () => {
  it('accepts contiguous ranges and an unbounded final range', () => {
    expect(commissionPolicySchema.parse(valid)).toEqual(valid)
  })

  it('rejects gaps, overlaps, missing final coverage and out-of-range rates', () => {
    expect(commissionPolicySchema.safeParse({ ...valid, brackets: [valid.brackets[0], { ...valid.brackets[1], minPriceMinor: 5_000_000_001 }] }).success).toBe(false)
    expect(commissionPolicySchema.safeParse({ ...valid, brackets: [valid.brackets[0], { ...valid.brackets[1], minPriceMinor: 4_999_999_999 }] }).success).toBe(false)
    expect(commissionPolicySchema.safeParse({ ...valid, brackets: [valid.brackets[0]] }).success).toBe(false)
    expect(commissionPolicySchema.safeParse({ ...valid, brackets: [{ minPriceMinor: 1, maxPriceMinor: null, ratePartsPerMillion: 1_000_001 }] }).success).toBe(false)
  })
})
