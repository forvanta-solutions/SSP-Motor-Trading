import { z } from 'zod'
import { customerPhoneSchema } from './customer-identity'

export const publicEnquirySchema = z.strictObject({
  name: z.string().trim().min(1).max(150),
  phone: z.union([customerPhoneSchema, z.literal('')]).optional(),
  email: z.string().trim().toLowerCase().pipe(z.union([z.email().max(254), z.literal('')])).optional(),
  message: z.string().trim().min(1).max(500),
  vehicleReference: z.string().regex(/^VEH-\d{4}-\d{6}$/).optional(),
  consent: z.literal(true),
  turnstileToken: z.string().min(1).max(2048),
}).refine(input => Boolean(input.phone || input.email), {
  message: 'Enter a phone number or email address', path: ['phone'],
})
