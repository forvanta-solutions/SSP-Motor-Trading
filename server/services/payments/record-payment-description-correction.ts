import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { recordPaymentDescriptionCorrectionSchema } from '../../../shared/validation/payment-correction'
import { verifiedPaymentByReferenceSql } from './verified-payment-by-reference-sql'

type Database = ReturnType<typeof drizzle>
type DescriptionCorrection = z.output<typeof recordPaymentDescriptionCorrectionSchema>

export async function recordPaymentDescriptionCorrection(db: Database, sessionId: string, input: DescriptionCorrection, evidenceKey: string) {
  const now = Date.now()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      WITH original AS (${verifiedPaymentByReferenceSql})
      INSERT INTO payment_corrections (id, sale_payment_id, import_payment_id, kind, amount_delta_minor,
        corrected_description, reason, evidence_object_key, authorized_by, authorized_at)
      SELECT ?, original.sale_payment_id, original.import_payment_id, 'description', 0, ?, ?, ?, actor.id, ?
      FROM original
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE (SELECT COUNT(*) FROM original) = 1
        AND NOT EXISTS (SELECT 1 FROM payment_corrections WHERE id = ?)
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
    `).bind(input.paymentReference, input.paymentReference, input.submissionId, input.correctedDescription, input.reason,
      evidenceKey, now, sessionId, input.submissionId, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'payment_correction', correction.id, 'record_description_correction', correction.authorized_by,
        correction.authorized_at, correction.reason
      FROM payment_corrections AS correction WHERE correction.id = ? AND correction.evidence_object_key = ?
        AND NOT EXISTS (SELECT 1 FROM business_audit_events WHERE entity_type = 'payment_correction' AND entity_id = correction.id)
    `).bind(crypto.randomUUID(), input.submissionId, evidenceKey),
  ])

  return recorded.meta.changes === 1 ? { id: input.submissionId, kind: 'description' as const } : null
}
