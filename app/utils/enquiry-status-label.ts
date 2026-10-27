export function enquiryStatusLabel(value: string) {
  if (value === 'new') return 'New'
  if (value === 'in-follow-up') return 'In follow-up'
  if (value === 'closed') return 'Closed'
  return value
}
