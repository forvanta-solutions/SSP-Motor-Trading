import { describe, expect, it } from 'vitest'
import { getColomboBusinessDate } from '../../shared/time/colombo'

describe('Colombo business dates', () => {
  it('keeps December 31 until local midnight', () => {
    expect(getColomboBusinessDate(Date.UTC(2026, 11, 31, 18, 29, 59, 999)))
      .toEqual({ year: 2026, month: 12, day: 31 })
  })

  it('starts the new business year at Colombo midnight', () => {
    expect(getColomboBusinessDate(Date.UTC(2026, 11, 31, 18, 30)))
      .toEqual({ year: 2027, month: 1, day: 1 })
  })

  it('handles leap day when the UTC date is still February 28', () => {
    expect(getColomboBusinessDate(Date.UTC(2028, 1, 28, 18, 30)))
      .toEqual({ year: 2028, month: 2, day: 29 })
  })

  it('rejects an invalid timestamp', () => {
    expect(() => getColomboBusinessDate(Number.NaN)).toThrow(RangeError)
  })
})
