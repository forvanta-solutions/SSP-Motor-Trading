import type { drizzle } from 'drizzle-orm/d1'
import { saleVerifiedPaymentTotalsSql } from '../sales/sale-verified-payment-totals'

type Database = ReturnType<typeof drizzle>
type SaleRow = { id: string, sellingPriceMinor: number }
type TotalsRow = { totalMinor: number }

export async function readDashboardFinancialTotals(db: Database) {
  const binding = db.$client
  const sales = await binding.prepare(`
    SELECT sale.id, sale.selling_price_minor AS sellingPriceMinor
    FROM sales AS sale
    JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sale.id
    WHERE sale.status = 'draft'
      AND NOT EXISTS (SELECT 1 FROM sale_handovers AS handover
        JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
        WHERE handover.sale_id = sale.id)
    ORDER BY sale.id
  `).all<SaleRow>()

  let verifiedMinor = BigInt(0)
  let outstandingMinor = BigInt(0)
  let creditMinor = BigInt(0)
  let unsettledSales = 0
  const rows = sales.results as SaleRow[]
  // D1 batch reads the same snapshot; each ledger query remains scoped to one sale.
  const results = rows.length
    ? await binding.batch(rows.map(sale => binding.prepare(saleVerifiedPaymentTotalsSql).bind(sale.id)))
    : []
  for (const [index, sale] of rows.entries()) {
    const total = (results[index]?.results[0] as TotalsRow | undefined)?.totalMinor
    if (total === undefined || !Number.isSafeInteger(total) || total < 0
      || !Number.isSafeInteger(sale.sellingPriceMinor) || sale.sellingPriceMinor <= 0) {
      throw new Error('Unsafe financial dashboard total')
    }
    const net = BigInt(total)
    const price = BigInt(sale.sellingPriceMinor)
    verifiedMinor += net
    if (net < price) {
      outstandingMinor += price - net
      unsettledSales++
    } else if (net > price) creditMinor += net - price
  }
  return {
    verifiedReceiptsMinor: verifiedMinor.toString(),
    outstandingMinor: outstandingMinor.toString(),
    creditMinor: creditMinor.toString(),
    unsettledSales,
  }
}
