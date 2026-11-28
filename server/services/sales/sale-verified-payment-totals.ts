import type { drizzle } from 'drizzle-orm/d1'
import { salePaymentLedgerSql } from './sale-payment-ledger-sql'

type Database = ReturnType<typeof drizzle>
export type VerifiedSalePaymentTotals = {
  advanceMinor: number
  downPaymentMinor: number
  finalBalanceMinor: number
  totalMinor: number
  grossMinor: string
  refundMinor: string
  correctionReductionMinor: string
}

export const saleVerifiedPaymentTotalsQuerySql = `
    ${salePaymentLedgerSql}, verified AS (
      SELECT *, amount_minor - refund_minor + correction_delta_minor AS net_minor FROM payment_ledger WHERE status = 'verified'
    )
    SELECT COALESCE(SUM(CASE WHEN stage = 'advance' THEN net_minor END), 0) AS advanceMinor,
      COALESCE(SUM(CASE WHEN stage = 'down_payment' THEN net_minor END), 0) AS downPaymentMinor,
      COALESCE(SUM(CASE WHEN stage = 'final_balance' THEN net_minor END), 0) AS finalBalanceMinor,
      COALESCE(SUM(net_minor), 0) AS totalMinor,
      CAST(COALESCE(SUM(amount_minor), 0) AS TEXT) AS grossMinor,
      CAST(COALESCE(SUM(refund_minor), 0) AS TEXT) AS refundMinor,
      CAST(COALESCE(-SUM(correction_delta_minor), 0) AS TEXT) AS correctionReductionMinor
    FROM verified
  `

export const saleVerifiedPaymentTotalsSql = `WITH payment_scope (sale_id) AS (VALUES (?)), ${saleVerifiedPaymentTotalsQuerySql}`

export async function saleVerifiedPaymentTotals(db: Database, saleId: string): Promise<VerifiedSalePaymentTotals> {
  const totals: VerifiedSalePaymentTotals | null = await db.$client.prepare(saleVerifiedPaymentTotalsSql).bind(saleId).first<VerifiedSalePaymentTotals>()
  if (!totals) throw new Error('Could not calculate verified sale payments')
  return totals
}
