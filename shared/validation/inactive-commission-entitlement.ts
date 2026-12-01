import { z } from 'zod'

export const decideInactiveCommissionEntitlementSchema = z.strictObject({
  decision: z.enum(['preserve', 'reject']),
  reason: z.string().trim().min(1).max(500),
})
