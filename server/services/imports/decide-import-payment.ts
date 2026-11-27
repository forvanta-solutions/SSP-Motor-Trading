import { and, eq } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import { importPayments } from '../../../database/schema/import-payments'
import type { decideImportPaymentSchema } from '../../../shared/validation/import-advance-payment'
import { deriveReceiptReference } from '../references/derive-reference'
import { importAdvanceCollectionSql, importDownPaymentCollectionSql } from './import-advance-collection-sql'
import { importPaymentNetAmountSql } from './import-payment-net-amount-sql'

type Database = ReturnType<typeof drizzle>
type ImportPaymentDecision = z.output<typeof decideImportPaymentSchema>

export async function decideImportPayment(
  db: Database,
  sessionId: string,
  importId: string,
  paymentId: string,
  input: ImportPaymentDecision,
) {
  const payment = await db.select({ reference: importPayments.reference }).from(importPayments)
    .where(and(eq(importPayments.id, paymentId), eq(importPayments.importId, importId))).get()
  if (!payment) return null

  const status = input.decision === 'verify' ? 'verified' : 'rejected'
  const receiptReference = input.decision === 'verify' ? deriveReceiptReference(payment.reference) : null
  const decisionId = crypto.randomUUID()
  const now = Date.now()
  const clearedAt = input.chequeClearedDate === undefined ? null : Date.parse(`${input.chequeClearedDate}T00:00:00+05:30`)
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      WITH review (cleared_at) AS (VALUES (?))
      INSERT INTO import_payment_decisions (id, payment_id, decision, reason, receipt_reference, cheque_cleared_at, decided_by, decided_at)
      SELECT ?, payment.id, ?, ?, ?, review.cleared_at, users.id, ?
      FROM import_payments AS payment
      CROSS JOIN review
      JOIN customer_import_terms ON customer_import_terms.import_id = payment.import_id
      JOIN vehicle_imports ON vehicle_imports.id = payment.import_id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE payment.id = ? AND payment.import_id = ? AND payment.reference = ?
        AND payment.payer = 'customer'
        AND payment.status = 'pending'
        AND ${importAdvanceCollectionSql}
        AND (
          (users.role = 'ceo' AND user_sessions.mfa_verified_at IS NOT NULL)
          OR (users.role = 'manager' AND users.id <> payment.recorded_by)
        )
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND ((? = 'reject' AND review.cleared_at IS NULL) OR (
          ? = 'verify' AND (payment.stage = 'advance' OR ${importDownPaymentCollectionSql})
          AND (payment.method = 'cash' OR COALESCE(length(trim(payment.evidence_object_key)), 0) > 0)
          AND ((payment.method = 'cheque' AND review.cleared_at BETWEEN payment.paid_at AND ?)
            OR (payment.method <> 'cheque' AND review.cleared_at IS NULL))
          AND payment.amount_minor <= CASE payment.stage WHEN 'advance' THEN customer_import_terms.advance_minor
            WHEN 'down_payment' THEN customer_import_terms.down_payment_minor END - COALESCE((
          SELECT SUM(${importPaymentNetAmountSql}) FROM import_payments
          WHERE import_id = payment.import_id AND stage = payment.stage AND status = 'verified'
        ), 0)))
    `).bind(clearedAt, decisionId, input.decision, input.reason, receiptReference, now, sessionId,
      paymentId, importId, payment.reference, now, now, input.decision, input.decision, now),
    binding.prepare(`
      UPDATE import_payments SET status = ?
      WHERE id = (SELECT payment_id FROM import_payment_decisions WHERE id = ?)
    `).bind(status, decisionId),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'payment', decision.payment_id, decision.decision || '_import_' || payment.stage,
        decision.decided_by, decision.decided_at, decision.reason
      FROM import_payment_decisions AS decision JOIN import_payments AS payment ON payment.id = decision.payment_id
      WHERE decision.id = ?
    `).bind(crypto.randomUUID(), decisionId),
  ])

  return recorded.meta.changes === 1 ? { id: paymentId, status, receiptReference } : null
}
