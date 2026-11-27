import type { drizzle } from 'drizzle-orm/d1'
import { paymentStatementEntriesSql } from '../documents/payment-statement-entries-sql'
import { salePaymentLedgerSql } from './sale-payment-ledger-sql'
import { saleVerifiedPaymentTotalsSql } from './sale-verified-payment-totals'
import type { VerifiedSalePaymentTotals } from './sale-verified-payment-totals'

type Database = ReturnType<typeof drizzle>
export type PaymentStatementContext = {
  reference: string, importReference: string | null, customerName: string, customerReference: string,
  vehicleReference: string | null, vehicleMake: string | null, vehicleModel: string | null, sellingPriceMinor: number,
  advanceMinor: number, downPaymentMinor: number, settlementSource: 'customer' | 'finance_company' | 'both',
  status: 'Confirmed' | 'Cancellation pending' | 'Cancelled' | 'Purchased',
  vehicleRequirements?: string
  downPaymentTiming?: string
  estimatedPrice?: boolean
}
export type PaymentStatementEntry = {
  kind: 'payment' | 'refund' | 'description' | 'amount' | 'reversal',
  paymentReference: string, reference: string | null, stage: 'advance' | 'down_payment' | 'final_balance',
  payer: 'customer' | 'finance_company', payerName: string | null, amountMinor: number,
  occurredAt: number, reason: string | null, description: string | null,
}
export type PaymentStatement = { sale: PaymentStatementContext, totals: VerifiedSalePaymentTotals, entries: PaymentStatementEntry[] }

export async function readSalePaymentStatement(db: Database, saleId: string): Promise<PaymentStatement | null> {
  const binding = db.$client
  const results: [{ results: PaymentStatementContext[] }, { results: VerifiedSalePaymentTotals[] }, { results: PaymentStatementEntry[] }] = await binding.batch([
    binding.prepare(`
      SELECT sales.reference, linked.reference AS importReference, customers.name AS customerName,
        customers.reference AS customerReference, vehicles.reference AS vehicleReference,
        vehicles.make AS vehicleMake, vehicles.model AS vehicleModel, sales.selling_price_minor AS sellingPriceMinor,
        COALESCE(sales.advance_minor, 0) AS advanceMinor, sales.down_payment_minor AS downPaymentMinor,
        sales.final_settlement_source AS settlementSource,
        CASE WHEN sales.status = 'cancelled' THEN 'Cancelled'
          WHEN cancellation.sale_id IS NOT NULL THEN 'Cancellation pending' ELSE 'Confirmed' END AS status
      FROM sales JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sales.id
      JOIN customers ON customers.id = sales.customer_id JOIN vehicles ON vehicles.id = sales.vehicle_id
      LEFT JOIN vehicle_imports AS linked ON linked.id = sales.import_id
      LEFT JOIN sale_cancellation_authorizations AS cancellation ON cancellation.sale_id = sales.id
      WHERE sales.id = ?
    `).bind(saleId),
    binding.prepare(saleVerifiedPaymentTotalsSql).bind(saleId),
    binding.prepare(`
      WITH payment_scope (sale_id) AS (VALUES (?)), ${salePaymentLedgerSql}, ${paymentStatementEntriesSql}
    `).bind(saleId),
  ])
  const [sale] = results[0].results
  const [totals] = results[1].results
  if (!sale || !totals) return null
  return { sale, totals, entries: results[2].results }
}
