import { z } from 'zod'
import { customerPhoneSchema } from './customer-identity'

export const internalEnquirySchema = z.strictObject({
  channel: z.enum(['walk-in', 'phone', 'whatsapp']),
  name: z.string().trim().min(1).max(150),
  phone: customerPhoneSchema.nullish(),
  email: z.string().trim().max(254).toLowerCase().pipe(z.email()).nullish(),
  message: z.string().trim().min(1).max(500),
})
