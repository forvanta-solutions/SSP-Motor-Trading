import { z } from 'zod'

export const paymentInboxQuerySchema = z.object({
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
  search: z.string().trim().toUpperCase().max(32).default(''),
  status: z.enum(['all', 'pending', 'verified', 'rejected']).default('pending'),
})

export type PaymentInboxRow = {
  id: string
  reference: string
  receiptReference: string | null
  saleId: string
  saleReference: string
  customerName: string
  customerReference: string
  vehicleReference: string
  stage: 'down_payment' | 'final_balance'
  payer: 'customer' | 'finance_company'
  payerName: string | null
  method: 'cash' | 'bank_transfer' | 'cheque'
  status: 'pending' | 'verified' | 'rejected'
  amountMinor: number
  paidAt: number
  recordedAt: number
}

export type PaymentInboxPage = {
  payments: PaymentInboxRow[]
  hasNextPage: boolean
  summary: { pending: number, verified: number, rejected: number, pendingAmountMinor: number }
}
