import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>
type RefundVoucher = {
  reference: string, paymentReference: string, saleReference: string | null, importReference: string | null,
  customerName: string, customerReference: string, amountMinor: number,
  method: 'cash' | 'bank_transfer' | 'cheque', executedAt: number, verifiedAt: number, reason: string,
}

export async function readRefundVoucher(db: Database, refundId: string): Promise<RefundVoucher | null> {
  const voucher: RefundVoucher | null = await db.$client.prepare(`
    SELECT refund.reference, COALESCE(sale_payment.reference, import_payment.reference) AS paymentReference,
      COALESCE(sale.reference, linked_sale.reference) AS saleReference, vehicle_imports.reference AS importReference,
      customer.name AS customerName, customer.reference AS customerReference, refund.amount_minor AS amountMinor,
      execution.method, execution.executed_at AS executedAt, decision.decided_at AS verifiedAt, refund.reason
    FROM payment_refunds AS refund
    JOIN payment_refund_executions AS execution ON execution.refund_id = refund.id
    JOIN payment_refund_decisions AS decision ON decision.refund_id = refund.id AND decision.decision = 'verify'
    LEFT JOIN sale_payments AS sale_payment ON sale_payment.id = refund.sale_payment_id
    LEFT JOIN sales AS sale ON sale.id = sale_payment.sale_id
    LEFT JOIN import_payments AS import_payment ON import_payment.id = refund.import_payment_id
    LEFT JOIN sale_import_payment_transfers AS transfer ON transfer.payment_id = import_payment.id
    LEFT JOIN sales AS linked_sale ON linked_sale.id = transfer.sale_id
    LEFT JOIN customer_import_terms AS terms ON terms.import_id = import_payment.import_id
    LEFT JOIN vehicle_imports ON vehicle_imports.id = COALESCE(import_payment.import_id, sale.import_id)
    JOIN customers AS customer ON customer.id = COALESCE(sale.customer_id, terms.customer_id)
    WHERE refund.id = ?
  `).bind(refundId).first<RefundVoucher>()
  return voucher
}
