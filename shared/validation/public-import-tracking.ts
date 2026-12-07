import { z } from 'zod'
import { customerPhoneSchema } from './customer-identity'

export const publicImportTrackingSchema = z.strictObject({
  reference: z.string().trim().toUpperCase().regex(/^IMP-\d{4}-\d{6}$/),
  phone: customerPhoneSchema,
  turnstileToken: z.string().min(1).max(2048),
})
