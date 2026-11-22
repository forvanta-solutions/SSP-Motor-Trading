export type SalePaymentHistoryRow = {
  id: string
  reference: string
  receiptReference: string | null
  stage: 'advance' | 'down_payment' | 'final_balance'
  payer: 'customer' | 'finance_company'
  payerName: string | null
  method: 'cash' | 'bank_transfer' | 'cheque'
  status: 'pending' | 'verified' | 'rejected'
  amountMinor: number
  paidAt: number
  chequeClearedAt: number | null
  hasEvidence: boolean
  source: 'sale' | 'import'
  canDecide: boolean
}

export type SalePaymentHistoryPage = {
  payments: SalePaymentHistoryRow[]
  hasNextPage: boolean
  canAuthorizeRefund: boolean
}
