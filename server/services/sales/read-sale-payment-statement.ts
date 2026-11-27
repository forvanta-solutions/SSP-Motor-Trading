import type { drizzle } from 'drizzle-orm/d1'
import { salePaymentLedgerSql } from './sale-payment-ledger-sql'
import { saleVerifiedPaymentTotalsSql } from './sale-verified-payment-totals'
import type { VerifiedSalePaymentTotals } from './sale-verified-payment-totals'

type Database = ReturnType<typeof drizzle>
type StatementSale = {
  reference: string, importReference: string | null, customerName: string, customerReference: string,
  vehicleReference: string, vehicleMake: string, vehicleModel: string, sellingPriceMinor: number,
  advanceMinor: number, downPaymentMinor: number, settlementSource: 'customer' | 'finance_company' | 'both',
  status: 'Confirmed' | 'Cancellation pending' | 'Cancelled',
}
type StatementEntry = {
  kind: 'payment' | 'refund' | 'description' | 'amount' | 'reversal',
  paymentReference: string, reference: string | null, stage: 'advance' | 'down_payment' | 'final_balance',
  payer: 'customer' | 'finance_company', payerName: string | null, amountMinor: number,
  occurredAt: number, reason: string | null, description: string | null,
}

export async function readSalePaymentStatement(db: Database, saleId: string) {
  const binding = db.$client
  const results: [{ results: StatementSale[] }, { results: VerifiedSalePaymentTotals[] }, { results: StatementEntry[] }] = await binding.batch([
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
      WITH payment_scope (sale_id) AS (VALUES (?)), ${salePaymentLedgerSql}, receipts AS (
        SELECT original.*, COALESCE(sale.reference, imported.reference) AS paymentReference,
          COALESCE(sale.payer, imported.payer) AS payer, sale.payer_name AS payerName,
          COALESCE(sale.paid_at, imported.paid_at) AS paidAt,
          COALESCE(sale_decision.receipt_reference, import_decision.receipt_reference) AS receiptReference
        FROM originals AS original
        LEFT JOIN sale_payments AS sale ON sale.id = original.sale_payment_id
        LEFT JOIN import_payments AS imported ON imported.id = original.import_payment_id
        LEFT JOIN sale_payment_decisions AS sale_decision ON sale_decision.payment_id = sale.id
        LEFT JOIN import_payment_decisions AS import_decision ON import_decision.payment_id = imported.id
        WHERE original.status = 'verified'
      ), entries AS (
        SELECT 'payment' AS kind, paymentReference, receiptReference AS reference, stage, payer, payerName,
          amount_minor AS amountMinor, paidAt AS occurredAt, NULL AS reason, NULL AS description,
          paymentReference AS sortId FROM receipts
        UNION ALL
        SELECT 'refund', receipt.paymentReference, refund.reference, receipt.stage, receipt.payer, receipt.payerName,
          -refund.amount_minor, execution.executed_at, refund.reason, NULL, refund.id
        FROM receipts AS receipt JOIN payment_refunds AS refund ON refund.sale_payment_id = receipt.sale_payment_id
          OR refund.import_payment_id = receipt.import_payment_id
        JOIN payment_refund_executions AS execution ON execution.refund_id = refund.id
        JOIN payment_refund_decisions AS decision ON decision.refund_id = refund.id AND decision.decision = 'verify'
        UNION ALL
        SELECT correction.kind, receipt.paymentReference, NULL, receipt.stage, receipt.payer, receipt.payerName,
          correction.amount_delta_minor, correction.authorized_at, correction.reason, correction.corrected_description, correction.id
        FROM receipts AS receipt JOIN payment_corrections AS correction ON correction.sale_payment_id = receipt.sale_payment_id
          OR correction.import_payment_id = receipt.import_payment_id
      )
      SELECT kind, paymentReference, reference, stage, payer, payerName, amountMinor, occurredAt, reason, description
      FROM entries ORDER BY occurredAt, CASE kind WHEN 'payment' THEN 0 ELSE 1 END, sortId
    `).bind(saleId),
  ])
  const [sale] = results[0].results
  const [totals] = results[1].results
  if (!sale || !totals) return null
  return { sale, totals, entries: results[2].results }
}
