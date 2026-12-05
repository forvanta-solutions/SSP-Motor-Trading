import { z } from 'zod'
import { customerPhoneSchema } from './customer-identity'

export const publicAppointmentSchema = z.strictObject({
  kind: z.enum(['showroom', 'test_drive']),
  name: z.string().trim().min(1).max(150),
  phone: z.union([customerPhoneSchema, z.literal('')]).optional(),
  email: z.string().trim().toLowerCase().pipe(z.union([z.email().max(254), z.literal('')])).optional(),
  preferredAt: z.iso.datetime({ offset: true }),
  vehicleReference: z.string().regex(/^VEH-\d{4}-\d{6}$/).optional(),
  notes: z.string().trim().max(500).optional(),
  consent: z.literal(true),
  turnstileToken: z.string().min(1).max(2048),
}).refine(input => Boolean(input.phone || input.email), {
  message: 'Enter a phone number or email address', path: ['phone'],
}).refine(input => input.kind !== 'test_drive' || Boolean(input.vehicleReference), {
  message: 'Choose a published vehicle for a test drive', path: ['vehicleReference'],
}).refine(input => Date.parse(input.preferredAt) > Date.now(), {
  message: 'Choose a future date and time', path: ['preferredAt'],
})
