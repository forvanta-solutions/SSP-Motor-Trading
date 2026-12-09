import type { drizzle } from 'drizzle-orm/d1'
import { formatColomboDateInput } from '../../../shared/time/colombo'
import { saleVerifiedPaymentTotalsSql } from '../sales/sale-verified-payment-totals'

type Database = ReturnType<typeof drizzle>
type SaleRow = { id: string, sellingPriceMinor: number, finalBalanceDueDate: string | null }
type TotalsRow = { totalMinor: number }

export async function readDashboardFinancialTotals(db: Database, now = Date.now()) {
  const binding = db.$client
  const sales = await binding.prepare(`
    SELECT sale.id, sale.selling_price_minor AS sellingPriceMinor,
      (SELECT agreement.final_balance_due_date FROM sale_agreements AS agreement
        WHERE agreement.sale_id = sale.id
        ORDER BY agreement.upload_version DESC LIMIT 1) AS finalBalanceDueDate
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
  let overdueMinor = BigInt(0)
  let unsettledSales = 0
  let overdueSales = 0
  const today = formatColomboDateInput(now)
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
      if (sale.finalBalanceDueDate && sale.finalBalanceDueDate < today) {
        overdueMinor += price - net
        overdueSales++
      }
    } else if (net > price) creditMinor += net - price
  }
  return {
    verifiedReceiptsMinor: verifiedMinor.toString(),
    outstandingMinor: outstandingMinor.toString(),
    creditMinor: creditMinor.toString(),
    overdueMinor: overdueMinor.toString(),
    unsettledSales,
    overdueSales,
  }
}
