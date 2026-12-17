import { parseLkrMinorUnits } from '../money/lkr'

export interface FinanceTerm {
  id: string
  label: string
  months: number | null
  /** Monthly instalment in LKR for every LKR 100,000 financed. */
  monthlyPer100k: string
}

// Indicative rates carried over from the v1 public site. Override through runtime config.
export const defaultFinanceTerms: FinanceTerm[] = [
  { id: 'three-years', label: '3 years', months: 36, monthlyPer100k: '3575.84' },
  { id: 'five-years', label: '5 years', months: 60, monthlyPer100k: '2483.00' },
  { id: 'six-years', label: '6 years', months: 72, monthlyPer100k: '2275.00' },
  { id: 'speed-draft', label: 'Speed draft / OD', months: null, monthlyPer100k: '1330.00' },
]

export type FinanceEstimate =
  | { ok: true, priceMinor: number, downPaymentMinor: number, financedMinor: number, monthlyMinor: number }
  | { ok: false, error: string }

/** Integer-cent estimate: financed × rate ÷ 100,000, rounded half up to the cent. */
export function estimateMonthlyPayment(price: string, downPayment: string, monthlyPer100k: string): FinanceEstimate {
  const priceMinor = parseLkrMinorUnits(price.replace(/,/g, ''))
  if (priceMinor === null || priceMinor === 0) return { ok: false, error: 'Enter a vehicle price greater than zero.' }

  const downPaymentMinor = downPayment.trim() === '' ? 0 : parseLkrMinorUnits(downPayment.replace(/,/g, ''))
  if (downPaymentMinor === null || downPaymentMinor > priceMinor) {
    return { ok: false, error: 'Down payment must be zero or more and cannot exceed the vehicle price.' }
  }

  const financedMinor = priceMinor - downPaymentMinor
  if (financedMinor === 0) return { ok: false, error: 'Enter a down payment that leaves an amount to finance.' }

  const rateMinor = parseLkrMinorUnits(monthlyPer100k)
  if (rateMinor === null || rateMinor === 0) return { ok: false, error: 'This estimate term is unavailable.' }

  // financedMinor (cents) × rateMinor (cents per LKR 100,000 = 10,000,000 cents) → cents.
  const monthly = (BigInt(financedMinor) * BigInt(rateMinor) + 5_000_000n) / 10_000_000n
  return { ok: true, priceMinor, downPaymentMinor, financedMinor, monthlyMinor: Number(monthly) }
}
