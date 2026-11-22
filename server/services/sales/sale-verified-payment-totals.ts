import type { drizzle } from 'drizzle-orm/d1'
import { salePaymentLedgerSql } from './sale-payment-ledger-sql'

type Database = ReturnType<typeof drizzle>
type VerifiedTotals = {
  advanceMinor: number
  downPaymentMinor: number
  finalBalanceMinor: number
  totalMinor: number
  grossMinor: string
  refundMinor: string
}

export async function saleVerifiedPaymentTotals(db: Database, saleId: string): Promise<VerifiedTotals> {
  const totals: VerifiedTotals | null = await db.$client.prepare(`
    WITH payment_scope (sale_id) AS (VALUES (?)), ${salePaymentLedgerSql}
    SELECT COALESCE(SUM(CASE WHEN stage = 'advance' THEN amount_minor - refund_minor END), 0) AS advanceMinor,
      COALESCE(SUM(CASE WHEN stage = 'down_payment' THEN amount_minor - refund_minor END), 0) AS downPaymentMinor,
      COALESCE(SUM(CASE WHEN stage = 'final_balance' THEN amount_minor - refund_minor END), 0) AS finalBalanceMinor,
      COALESCE(SUM(amount_minor - refund_minor), 0) AS totalMinor,
      CAST(COALESCE(SUM(amount_minor), 0) AS TEXT) AS grossMinor,
      CAST(COALESCE(SUM(refund_minor), 0) AS TEXT) AS refundMinor
    FROM payment_ledger WHERE status = 'verified'
  `).bind(saleId).first<VerifiedTotals>()
  if (!totals) throw new Error('Could not calculate verified sale payments')
  return totals
}
