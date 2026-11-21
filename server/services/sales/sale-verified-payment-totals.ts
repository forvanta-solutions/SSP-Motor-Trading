import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>
type VerifiedTotals = { advanceMinor: number, downPaymentMinor: number, finalBalanceMinor: number, totalMinor: number }

export async function saleVerifiedPaymentTotals(db: Database, saleId: string): Promise<VerifiedTotals> {
  const totals: VerifiedTotals | null = await db.$client.prepare(`
    WITH verified AS (
      SELECT stage, amount_minor FROM sale_payments WHERE sale_id = ? AND status = 'verified'
      UNION ALL
      SELECT payment.stage, payment.amount_minor FROM sale_import_payment_transfers AS transfer
      JOIN import_payments AS payment ON payment.id = transfer.payment_id
      JOIN sales ON sales.id = transfer.sale_id AND sales.import_id = payment.import_id
      WHERE transfer.sale_id = ? AND payment.status = 'verified'
    )
    SELECT COALESCE(SUM(CASE WHEN stage = 'advance' THEN amount_minor END), 0) AS advanceMinor,
      COALESCE(SUM(CASE WHEN stage = 'down_payment' THEN amount_minor END), 0) AS downPaymentMinor,
      COALESCE(SUM(CASE WHEN stage = 'final_balance' THEN amount_minor END), 0) AS finalBalanceMinor,
      COALESCE(SUM(amount_minor), 0) AS totalMinor
    FROM verified
  `).bind(saleId, saleId).first<VerifiedTotals>()
  if (!totals) throw new Error('Could not calculate verified sale payments')
  return totals
}
