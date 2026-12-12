import { z } from 'zod'

export const authorizeAppointmentEmailRetrySchema = z.strictObject({
  confirmedNotAccepted: z.literal(true),
  reason: z.string().trim().min(1).max(500),
  providerEvidenceReference: z.string().trim().min(1).max(200),
})
