import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { decidePaymentRefundSchema } from '../../../shared/validation/payment-refund'

type Database = ReturnType<typeof drizzle>
type RefundDecision = z.output<typeof decidePaymentRefundSchema>

export async function decidePaymentRefund(db: Database, sessionId: string, refundId: string, input: RefundDecision) {
  const auditId = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [decided] = await binding.batch([
    binding.prepare(`
      WITH candidate (refund_id, decision) AS (VALUES (?, ?))
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'refund', refund.id, candidate.decision || '_refund', actor.id, ?, ?
      FROM candidate
      JOIN payment_refunds AS refund ON refund.id = candidate.refund_id
      LEFT JOIN payment_refund_executions AS execution ON execution.refund_id = refund.id
      LEFT JOIN sale_payments AS sale_payment ON sale_payment.id = refund.sale_payment_id AND sale_payment.status = 'verified'
      LEFT JOIN import_payments AS import_payment ON import_payment.id = refund.import_payment_id AND import_payment.status = 'verified'
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE NOT EXISTS (SELECT 1 FROM payment_refund_decisions WHERE refund_id = refund.id)
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
        AND (
          (candidate.decision = 'cancel' AND execution.refund_id IS NULL)
          OR (candidate.decision IN ('verify', 'reject') AND execution.refund_id IS NOT NULL)
        )
        AND (candidate.decision <> 'verify' OR refund.amount_minor <= COALESCE(sale_payment.amount_minor, import_payment.amount_minor) + COALESCE((
          SELECT SUM(amount_delta_minor) FROM payment_corrections
          WHERE sale_payment_id = refund.sale_payment_id OR import_payment_id = refund.import_payment_id
        ), 0) - COALESCE((
          SELECT SUM(previous.amount_minor) FROM payment_refunds AS previous
          JOIN payment_refund_decisions AS decision ON decision.refund_id = previous.id AND decision.decision = 'verify'
          WHERE previous.sale_payment_id = refund.sale_payment_id OR previous.import_payment_id = refund.import_payment_id
        ), 0))
    `).bind(refundId, input.decision, auditId, now, input.reason, sessionId, now, now),
    binding.prepare(`
      INSERT INTO payment_refund_decisions (refund_id, decision, reason, decided_by, decided_at)
      SELECT entity_id, ?, reason, actor_id, occurred_at FROM business_audit_events WHERE id = ?
    `).bind(input.decision, auditId),
  ])

  return decided.meta.changes === 1 ? { id: refundId, decision: input.decision } : null
}
