import type { CommissionBracket } from '../validation/commission-policy'

const rateDenominator = 1_000_000n

/** Apply one bracket's rate to the entire approved selling price, rounding to the nearest LKR cent. */
export function calculateCommissionMinor(priceMinor: number, brackets: readonly CommissionBracket[]): number {
  if (!Number.isSafeInteger(priceMinor) || priceMinor < 1) {
    throw new RangeError('Expected a positive selling price in LKR minor units')
  }
  const bracket = brackets.find(item => priceMinor >= item.minPriceMinor
    && (item.maxPriceMinor === null || priceMinor <= item.maxPriceMinor))
  if (!bracket || !Number.isInteger(bracket.ratePartsPerMillion)
    || bracket.ratePartsPerMillion < 0 || bracket.ratePartsPerMillion > 1_000_000) {
    throw new RangeError('No valid commission bracket covers this selling price')
  }
  const product = BigInt(priceMinor) * BigInt(bracket.ratePartsPerMillion)
  return Number((product + rateDenominator / 2n) / rateDenominator)
}
