import { expect, it } from 'vitest'
import { canChangeEnquiryStatus, enquiryStatusChangeSchema } from '../../shared/validation/enquiry-status'

it.each([
  { current: 'new', next: 'in-follow-up', allowed: true },
  { current: 'new', next: 'closed', allowed: true },
  { current: 'in-follow-up', next: 'closed', allowed: true },
  { current: 'closed', next: 'in-follow-up', allowed: true },
  { current: 'in-follow-up', next: 'in-follow-up', allowed: false },
  { current: 'closed', next: 'closed', allowed: false },
] as const)('$current to $next is allowed: $allowed', ({ current, next, allowed }) => {
  expect(canChangeEnquiryStatus(current, next)).toBe(allowed)
})

it('rejects a return to New and invalid versions', () => {
  expect(enquiryStatusChangeSchema.safeParse({ version: 1, status: 'new' }).success).toBe(false)
  expect(enquiryStatusChangeSchema.safeParse({ version: -1, status: 'closed' }).success).toBe(false)
})
