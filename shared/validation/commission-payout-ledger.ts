import { z } from 'zod'

export const commissionPayoutLedgerQuerySchema = z.object({
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
  search: z.string().trim().max(64).default(''),
  status: z.enum(['all', 'unpaid', 'pending', 'verified']).default('all'),
})

export type CommissionPayoutLedgerRow = {
  saleId: string
  saleReference: string
  vehicle: string
  representativeName: string
  sellingPriceMinor: number
  approvedAmountMinor: number
  approvedAt: number
  payoutReference: string | null
  payoutStatus: 'unpaid' | 'pending' | 'verified'
  payoutMethod: 'cash' | 'bank_transfer' | 'cheque' | null
  paidAt: number | null
}

export type CommissionPayoutLedgerPage = {
  entries: CommissionPayoutLedgerRow[]
  hasNextPage: boolean
  summary: { entries: number, paidEntries: number, paidMinor: number, unpaidMinor: number }
}
