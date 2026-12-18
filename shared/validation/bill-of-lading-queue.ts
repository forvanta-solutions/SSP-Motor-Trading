import { z } from 'zod'

export const billOfLadingQueueStatuses = ['awaiting', 'approved', 'rejected', 'on_hold'] as const
export type BillOfLadingQueueStatus = typeof billOfLadingQueueStatuses[number]

export const billOfLadingQueueQuerySchema = z.object({
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
  status: z.enum(['all', ...billOfLadingQueueStatuses]).default('awaiting'),
})

export type BillOfLadingQueueRow = {
  id: string
  reference: string
  version: number
  type: 'company_stock' | 'customer_specific'
  vehicle: string
  vehicleReference: string
  customerName: string | null
  purchasedAt: number
  status: BillOfLadingQueueStatus
  lastDecidedAt: number | null
  lastDecidedBy: string | null
  lastNotes: string | null
}

export type BillOfLadingQueuePage = {
  imports: BillOfLadingQueueRow[]
  hasNextPage: boolean
  counts: Record<BillOfLadingQueueStatus | 'all', number>
}
