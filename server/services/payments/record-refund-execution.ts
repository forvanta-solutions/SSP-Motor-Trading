import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { recordRefundExecutionSchema } from '../../../shared/validation/payment-refund'

type Database = ReturnType<typeof drizzle>
type RefundExecution = z.output<typeof recordRefundExecutionSchema>

export async function recordRefundExecution(db: Database, sessionId: string, refundId: string, input: RefundExecution, evidenceKey: string) {
  const now = Date.now()
  const executedAt = Date.parse(`${input.executionDate}T00:00:00+05:30`)
  const nextDay = executedAt + 86_400_000
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO payment_refund_executions (
        refund_id, method, executed_at, evidence_object_key, transaction_reference, recorded_by, recorded_at
      )
      SELECT refund.id, ?, ?, ?, ?, actor.id, ?
      FROM payment_refunds AS refund
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE refund.id = ? AND refund.authorized_at < ? AND ? <= ?
        AND NOT EXISTS (SELECT 1 FROM payment_refund_executions WHERE refund_id = refund.id)
        AND NOT EXISTS (SELECT 1 FROM payment_refund_decisions WHERE refund_id = refund.id)
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
    `).bind(input.method, executedAt, evidenceKey, input.transactionReference ?? null, now,
      sessionId, refundId, nextDay, executedAt, now, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'refund', refund_id, 'record_refund_execution', recorded_by, recorded_at
      FROM payment_refund_executions WHERE refund_id = ? AND evidence_object_key = ?
        AND NOT EXISTS (
          SELECT 1 FROM business_audit_events WHERE entity_type = 'refund'
            AND entity_id = payment_refund_executions.refund_id AND action = 'record_refund_execution'
        )
    `).bind(crypto.randomUUID(), refundId, evidenceKey),
  ])

  return recorded.meta.changes === 1 ? { id: refundId, status: 'executed' as const } : null
}
