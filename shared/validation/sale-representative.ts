import { z } from 'zod'

export const assignSaleRepresentativeSchema = z.strictObject({
  previousRepresentativeId: z.uuid().nullable(),
  representativeId: z.uuid(),
  reason: z.string().trim().min(1).max(500),
}).refine(input => input.previousRepresentativeId !== input.representativeId, {
  path: ['representativeId'], message: 'Choose a different Representative.',
})
