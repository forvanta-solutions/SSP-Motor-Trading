import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { recordPaymentCorrectionSchema } from '../../../shared/validation/payment-correction'
import { verifiedPaymentByReferenceSql } from './verified-payment-by-reference-sql'

type Database = ReturnType<typeof drizzle>
type Correction = z.output<typeof recordPaymentCorrectionSchema>

export async function recordPaymentCorrection(db: Database, sessionId: string, input: Correction, evidenceKey: string) {
  const kind = 'kind' in input ? input.kind : 'description'
  const delta = 'amountDeltaMinor' in input ? input.amountDeltaMinor : 0
  const description = 'correctedDescription' in input ? input.correctedDescription : null
  const now = Date.now()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      WITH original AS (${verifiedPaymentByReferenceSql}), limits AS (
        SELECT original.*,
          original.amount_minor + COALESCE((
            SELECT SUM(amount_delta_minor) FROM payment_corrections
            WHERE sale_payment_id = original.sale_payment_id OR import_payment_id = original.import_payment_id
          ), 0) AS corrected_minor,
          COALESCE((
            SELECT SUM(refund.amount_minor) FROM payment_refunds AS refund
            LEFT JOIN payment_refund_decisions AS decision ON decision.refund_id = refund.id
            LEFT JOIN payment_refund_executions AS execution ON execution.refund_id = refund.id
            WHERE (refund.sale_payment_id = original.sale_payment_id OR refund.import_payment_id = original.import_payment_id)
              AND (decision.refund_id IS NULL OR decision.decision = 'verify' OR execution.refund_id IS NOT NULL)
          ), 0) AS reserved_refunds,
          COALESCE((
            SELECT SUM(refund.amount_minor) FROM payment_refunds AS refund
            JOIN payment_refund_decisions AS decision ON decision.refund_id = refund.id AND decision.decision = 'verify'
            WHERE refund.sale_payment_id = original.sale_payment_id OR refund.import_payment_id = original.import_payment_id
          ), 0) AS verified_refunds
        FROM original
      )
      INSERT INTO payment_corrections (id, sale_payment_id, import_payment_id, kind, amount_delta_minor,
        corrected_description, reason, evidence_object_key, authorized_by, authorized_at)
      SELECT ?, limits.sale_payment_id, limits.import_payment_id, ?, ?, ?, ?, ?, actor.id, ?
      FROM limits
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE (SELECT COUNT(*) FROM original) = 1
        AND (? = 'description' OR (? < 0 AND -? <= limits.corrected_minor - limits.reserved_refunds
          AND (EXISTS (
            SELECT 1 FROM sale_confirmations AS confirmation
            JOIN sales ON sales.id = confirmation.sale_id AND sales.status = 'draft'
            WHERE sales.id = (SELECT sale_id FROM sale_payments WHERE id = limits.sale_payment_id)
          ) OR EXISTS (
            SELECT 1 FROM import_payments AS payment
            JOIN vehicle_imports ON vehicle_imports.id = payment.import_id
            WHERE payment.id = limits.import_payment_id AND vehicle_imports.type = 'customer_specific'
              AND vehicle_imports.status IN ('confirmed', 'purchased') AND vehicle_imports.released_at IS NULL
              AND NOT EXISTS (
                SELECT 1 FROM sale_import_payment_transfers AS transfer JOIN sales ON sales.id = transfer.sale_id
                WHERE transfer.payment_id = payment.id AND sales.status <> 'draft'
              )
          ))
          AND (? <> 'reversal' OR -? = limits.corrected_minor - limits.verified_refunds)))
        AND NOT EXISTS (SELECT 1 FROM payment_corrections WHERE id = ?)
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
    `).bind(input.paymentReference, input.paymentReference, input.submissionId, kind, delta, description, input.reason,
      evidenceKey, now, sessionId, kind, delta, delta, kind, delta, input.submissionId, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'payment_correction', correction.id, 'record_' || correction.kind || '_correction', correction.authorized_by,
        correction.authorized_at, correction.reason
      FROM payment_corrections AS correction WHERE correction.id = ? AND correction.evidence_object_key = ?
        AND NOT EXISTS (SELECT 1 FROM business_audit_events WHERE entity_type = 'payment_correction' AND entity_id = correction.id)
    `).bind(crypto.randomUUID(), input.submissionId, evidenceKey),
  ])

  return recorded.meta.changes === 1 ? { id: input.submissionId, kind } : null
}
