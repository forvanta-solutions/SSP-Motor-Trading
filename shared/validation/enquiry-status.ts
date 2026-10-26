import { z } from 'zod'

export const enquiryStatusChangeSchema = z.strictObject({
  version: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER - 1),
  status: z.enum(['in-follow-up', 'closed']),
})

export function canChangeEnquiryStatus(current: string, next: 'in-follow-up' | 'closed') {
  return current === 'new'
    || (current === 'in-follow-up' && next === 'closed')
    || (current === 'closed' && next === 'in-follow-up')
}
