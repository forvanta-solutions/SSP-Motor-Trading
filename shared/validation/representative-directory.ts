import { z } from 'zod'

export const representativeDirectoryQuerySchema = z.object({
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
  search: z.string().trim().max(64).default(''),
  status: z.enum(['all', 'active', 'pending', 'inactive']).default('all'),
})

export type RepresentativeDirectoryRow = {
  id: string
  name: string
  username: string
  email: string
  phone: string
  status: 'active' | 'pending' | 'inactive'
  assignedSales: number
  completedSales: number
  approvedCommissionMinor: number
  paidCommissionMinor: number
}

export type RepresentativeDirectoryPage = {
  representatives: RepresentativeDirectoryRow[]
  hasNextPage: boolean
}
