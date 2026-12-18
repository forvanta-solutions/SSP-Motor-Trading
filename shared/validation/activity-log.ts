import { z } from 'zod'

export const activityEntityTypes = ['sale', 'import', 'vehicle', 'reservation', 'quotation', 'customer', 'enquiry', 'handover', 'payment', 'refund', 'commission_payout'] as const

const dateInput = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => !Number.isNaN(Date.parse(`${value}T00:00:00+05:30`)))

export const activityLogQuerySchema = z.object({
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
  search: z.string().trim().max(64).default(''),
  entity: z.enum(['all', ...activityEntityTypes]).default('all'),
  from: dateInput.optional(),
  to: dateInput.optional(),
}).refine(query => !query.from || !query.to || query.from <= query.to, { message: 'From must be on or before To' })

// Sri Lanka has no daylight saving, so a business date always starts at +05:30.
export function colomboDayStart(date: string) {
  return Date.parse(`${date}T00:00:00+05:30`)
}

export type ActivityLogRow = {
  id: string
  entityType: string
  entityId: string
  entityReference: string | null
  action: string
  actorName: string
  actorRole: string
  occurredAt: number
  reason: string | null
}

export type ActivityLogPage = { events: ActivityLogRow[], hasNextPage: boolean }
