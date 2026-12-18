import { z } from 'zod'

export const representativeSaleStatuses = ['open', 'confirmed', 'cancellation_pending', 'completed', 'expired', 'cancelled'] as const
export type RepresentativeSaleStatus = typeof representativeSaleStatuses[number]

export const representativeSalesQuerySchema = z.object({
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
  search: z.string().trim().max(64).default(''),
  status: z.enum(['all', ...representativeSaleStatuses]).default('all'),
})

export type RepresentativeSaleRow = {
  id: string
  reference: string
  vehicle: string
  vehicleReference: string
  customerName: string
  status: RepresentativeSaleStatus
  sellingPriceMinor: number
  createdAt: number
}

export type RepresentativeSalesPage = {
  sales: RepresentativeSaleRow[]
  hasNextPage: boolean
  total: number
}

export type StaffSalesSummary = {
  open: number
  confirmed: number
  completed: number
  closed: number
}
