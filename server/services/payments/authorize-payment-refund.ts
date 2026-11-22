import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { authorizePaymentRefundSchema } from '../../../shared/validation/payment-refund'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type RefundAuthorization = z.output<typeof authorizePaymentRefundSchema>

export async function authorizePaymentRefund(db: Database, sessionId: string, input: RefundAuthorization) {
  const now = Date.now()
  const reference = await allocateReference(db, 'REF', now)
  const binding = db.$client
  const [authorized] = await binding.batch([
    binding.prepare(`
      WITH original (sale_payment_id, import_payment_id, amount_minor) AS (
        SELECT payment.id, NULL, payment.amount_minor FROM sale_payments AS payment
        JOIN sale_payment_decisions AS decision ON decision.payment_id = payment.id
          AND decision.decision = 'verify' AND decision.receipt_reference IS NOT NULL
        WHERE payment.reference = ? AND payment.status = 'verified'
        UNION ALL
        SELECT NULL, payment.id, payment.amount_minor FROM import_payments AS payment
        JOIN import_payment_decisions AS decision ON decision.payment_id = payment.id
          AND decision.decision = 'verify' AND decision.receipt_reference IS NOT NULL
        WHERE payment.reference = ? AND payment.status = 'verified'
      )
      INSERT INTO payment_refunds (id, reference, sale_payment_id, import_payment_id, amount_minor, reason, authorized_by, authorized_at)
      SELECT ?, ?, original.sale_payment_id, original.import_payment_id, ?, ?, actor.id, ?
      FROM original
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE (SELECT COUNT(*) FROM original) = 1
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
        AND NOT EXISTS (SELECT 1 FROM payment_refunds WHERE id = ?)
        AND ? <= original.amount_minor - COALESCE((
          SELECT SUM(refund.amount_minor) FROM payment_refunds AS refund
          LEFT JOIN payment_refund_decisions AS decision ON decision.refund_id = refund.id
          LEFT JOIN payment_refund_executions AS execution ON execution.refund_id = refund.id
          WHERE (refund.sale_payment_id = original.sale_payment_id OR refund.import_payment_id = original.import_payment_id)
            AND (decision.refund_id IS NULL OR decision.decision = 'verify' OR execution.refund_id IS NOT NULL)
        ), 0)
    `).bind(input.paymentReference, input.paymentReference, input.submissionId, reference, input.amountMinor, input.reason,
      now, sessionId, now, now, input.submissionId, input.amountMinor),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'refund', id, 'authorize_refund', authorized_by, authorized_at, reason
      FROM payment_refunds WHERE id = ? AND reference = ?
    `).bind(crypto.randomUUID(), input.submissionId, reference),
  ])

  return authorized.meta.changes === 1 ? { id: input.submissionId, reference, status: 'authorized' as const } : null
}
