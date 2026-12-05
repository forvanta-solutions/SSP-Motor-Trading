import { z } from 'zod'

export const appointmentDecisionSchema = z.strictObject({
  version: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER - 1),
  decision: z.enum(['confirm', 'reject', 'reschedule']),
  scheduledAt: z.iso.datetime({ offset: true }).nullable(),
  reason: z.string().trim().max(500).nullable(),
}).refine(input => input.decision === 'reject' ? input.scheduledAt === null : input.scheduledAt !== null, {
  message: 'Confirm or reschedule with a date and time', path: ['scheduledAt'],
}).refine(input => input.decision === 'confirm' || Boolean(input.reason), {
  message: 'Enter a reason', path: ['reason'],
})
