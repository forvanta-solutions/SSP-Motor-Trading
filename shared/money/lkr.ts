export const defaultDownPaymentLkr = '35000000.00'

// Use decimal text at the input boundary and safe integer cents for storage.
export function parseLkrMinorUnits(amount: string): number | null {
  const match = /^(\d{1,14})(?:\.(\d{1,2}))?$/.exec(amount.trim())
  if (!match) {
    return null
  }

  const [, whole, fraction = ''] = match
  const minorUnits = Number(whole + fraction.padEnd(2, '0'))
  return Number.isSafeInteger(minorUnits) ? minorUnits : null
}

export function formatLkrMinorUnits(minorUnits: number | bigint): string {
  if ((typeof minorUnits === 'number' && !Number.isSafeInteger(minorUnits)) || minorUnits < 0) {
    throw new RangeError('Expected non-negative safe integer LKR minor units')
  }

  const digits = String(minorUnits).padStart(3, '0')
  return digits.slice(0, -2) + '.' + digits.slice(-2)
}

// Customer-facing price text: thousands separators, and no cents when they are zero (8,500,000 or 8,500,000.50).
export function formatLkrForDisplay(minorUnits: number | bigint): string {
  const [whole = '0', cents = '00'] = formatLkrMinorUnits(minorUnits).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return cents === '00' ? grouped : `${grouped}.${cents}`
}
