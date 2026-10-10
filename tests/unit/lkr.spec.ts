import { describe, expect, it } from 'vitest'
import { formatLkrMinorUnits, parseLkrMinorUnits } from '../../shared/money/lkr'

describe('LKR minor units', () => {
  it.each([
    ['0', 0],
    ['0.01', 1],
    [' 1.2 ', 120],
    ['35000000.00', 3_500_000_000],
    ['90071992547409.91', Number.MAX_SAFE_INTEGER],
  ])('parses %s exactly and round-trips its normalized value', (amount, minorUnits) => {
    expect(parseLkrMinorUnits(amount)).toBe(minorUnits)
    expect(parseLkrMinorUnits(formatLkrMinorUnits(minorUnits))).toBe(minorUnits)
  })

  it.each(['', '-1.00', '1.001', '1e3', '1,000', '90071992547409.92'])('rejects %j', (amount) => {
    expect(parseLkrMinorUnits(amount)).toBeNull()
  })

  it('formats exact decimal text with two fractional digits', () => {
    expect(formatLkrMinorUnits(1)).toBe('0.01')
    expect(formatLkrMinorUnits(3_500_000_000)).toBe('35000000.00')
    expect(formatLkrMinorUnits(Number.MAX_SAFE_INTEGER)).toBe('90071992547409.91')
  })

  it.each([-1, 0.5, Number.MAX_SAFE_INTEGER + 1])('rejects invalid stored value %s', (minorUnits) => {
    expect(() => formatLkrMinorUnits(minorUnits)).toThrow(RangeError)
  })
})
