import { and, eq } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import { salePayments } from '../../../database/schema/sale-payments'
import type { decideSalePaymentSchema } from '../../../shared/validation/sale-payment'
import { deriveReceiptReference } from '../references/derive-reference'

type Database = ReturnType<typeof drizzle>
type PaymentDecision = z.output<typeof decideSalePaymentSchema>

export async function decideSalePayment(
  db: Database, sessionId: string, saleId: string, paymentId: string, input: PaymentDecision,
) {
  const payment = await db.select({ reference: salePayments.reference }).from(salePayments)
    .where(and(eq(salePayments.id, paymentId), eq(salePayments.saleId, saleId))).get()
  if (!payment) return null

  const verifying = input.decision === 'verify'
  const status = verifying ? 'verified' : 'rejected'
  const receiptReference = verifying ? deriveReceiptReference(payment.reference) : null
  const decisionId = crypto.randomUUID()
  const now = Date.now()
  const chequeClearedAt = input.chequeClearedDate === undefined ? null : Date.parse(`${input.chequeClearedDate}T00:00:00+05:30`)
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      WITH review (cheque_cleared_at) AS (VALUES (?)), verified_amounts AS (
        SELECT stage, amount_minor FROM sale_payments WHERE sale_id = ? AND status = 'verified'
        UNION ALL
        SELECT payment.stage, payment.amount_minor FROM sale_import_payment_transfers AS transfer
        JOIN import_payments AS payment ON payment.id = transfer.payment_id
        JOIN sales ON sales.id = transfer.sale_id AND sales.import_id = payment.import_id
        WHERE transfer.sale_id = ? AND payment.status = 'verified'
      )
      INSERT INTO sale_payment_decisions (id, payment_id, decision, reason, receipt_reference, cheque_cleared_at, decided_by, decided_at)
      SELECT ?, payment.id, ?, ?, ?, review.cheque_cleared_at, actor.id, ?
      FROM sale_payments AS payment
      CROSS JOIN review
      JOIN sales ON sales.id = payment.sale_id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE payment.id = ? AND payment.sale_id = ? AND payment.reference = ?
        AND payment.status = 'pending'
        AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND ((actor.role = 'ceo' AND session.mfa_verified_at IS NOT NULL)
          OR (actor.role = 'manager' AND actor.id <> payment.recorded_by))
        AND session.revoked_at IS NULL AND session.created_at <= ? AND session.expires_at > ?
        AND ((? = 'reject' AND review.cheque_cleared_at IS NULL) OR (
          ? = 'verify'
          AND (payment.method = 'cash' OR COALESCE(length(trim(payment.evidence_object_key)), 0) > 0)
          AND ((payment.method = 'cheque' AND review.cheque_cleared_at BETWEEN payment.paid_at AND ?)
            OR (payment.method <> 'cheque' AND review.cheque_cleared_at IS NULL))
          AND sales.status = 'draft'
          AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
          AND EXISTS (
            SELECT 1 FROM vehicle_allocations WHERE vehicle_id = sales.vehicle_id
              AND owner_type = 'sale' AND owner_id = sales.id
          )
          AND ((payment.stage = 'down_payment' AND payment.payer = 'customer')
            OR (payment.stage = 'final_balance' AND sales.final_settlement_source IN (payment.payer, 'both')))
          AND payment.amount_minor <= CASE payment.stage
            WHEN 'down_payment' THEN sales.down_payment_minor
            ELSE sales.selling_price_minor - COALESCE(sales.advance_minor, 0) - sales.down_payment_minor
          END - COALESCE((SELECT SUM(amount_minor) FROM verified_amounts WHERE stage = payment.stage), 0)
          AND payment.amount_minor <= sales.selling_price_minor - COALESCE((SELECT SUM(amount_minor) FROM verified_amounts), 0)
        ))
    `).bind(chequeClearedAt, saleId, saleId, decisionId, input.decision, input.reason, receiptReference, now, sessionId,
      paymentId, saleId, payment.reference, now, now, input.decision, input.decision, now),
    binding.prepare(`
      UPDATE sale_payments SET status = ?
      WHERE id = (SELECT payment_id FROM sale_payment_decisions WHERE id = ?)
    `).bind(status, decisionId),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT id, 'payment', payment_id, ?, decided_by, decided_at, reason
      FROM sale_payment_decisions WHERE id = ?
    `).bind(verifying ? 'verify_sale_payment' : 'reject_sale_payment', decisionId),
  ])

  return recorded.meta.changes === 1 ? { id: paymentId, status, receiptReference } : null
}
