export const businessTimeZone = 'Asia/Colombo'

const businessDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: businessTimeZone,
  calendar: 'gregory',
  numberingSystem: 'latn',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Convert a UTC timestamp in milliseconds to its Colombo calendar date. */
export function getColomboBusinessDate(timestampMs: number) {
  const parts = businessDateFormatter.formatToParts(timestampMs)
  const value = (type: 'year' | 'month' | 'day') => Number(parts.find(part => part.type === type)?.value)

  return { year: value('year'), month: value('month'), day: value('day') }
}
