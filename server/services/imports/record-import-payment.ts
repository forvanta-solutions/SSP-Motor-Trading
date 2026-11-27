import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { createCashImportAdvanceSchema, createCashImportDownPaymentSchema, createNonCashImportPaymentSchema } from '../../../shared/validation/import-advance-payment'
import { allocateReference } from '../references/allocate-reference'
import { importAdvanceCollectionSql, importDownPaymentCollectionSql } from './import-advance-collection-sql'
import { importPaymentNetAmountSql } from './import-payment-net-amount-sql'

type Database = ReturnType<typeof drizzle>
type ImportPayment = z.output<ReturnType<typeof createCashImportAdvanceSchema | typeof createCashImportDownPaymentSchema | typeof createNonCashImportPaymentSchema>>

export async function recordImportPayment(db: Database, sessionId: string, importId: string, input: ImportPayment, evidenceKey: string | null = null) {
  if (input.method !== 'cash' && !evidenceKey) return null
  const paidAt = Date.parse(`${input.paymentDate}T00:00:00+05:30`)
  const reference = await allocateReference(db, 'PAY')
  const now = Date.now()
  const binding = db.$client
  const eventId = crypto.randomUUID()
  const [created] = await binding.batch([
    binding.prepare(`
      WITH candidate (stage, amount_minor) AS (VALUES (?, ?))
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'payment', ?, 'record_import_' || candidate.stage, users.id, ?
      FROM customer_import_terms
      CROSS JOIN candidate
      JOIN vehicle_imports ON vehicle_imports.id = customer_import_terms.import_id
      JOIN customers ON customers.id = customer_import_terms.customer_id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicle_imports.id = ? AND ${importAdvanceCollectionSql} AND customers.archived_at IS NULL
        AND (candidate.stage = 'advance' OR ${importDownPaymentCollectionSql})
        AND users.role IN ('ceo', 'manager')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND NOT EXISTS (SELECT 1 FROM import_payments WHERE id = ?)
        AND candidate.amount_minor <= CASE candidate.stage WHEN 'advance' THEN customer_import_terms.advance_minor
          WHEN 'down_payment' THEN customer_import_terms.down_payment_minor END - COALESCE((
          SELECT SUM(${importPaymentNetAmountSql}) FROM import_payments
          WHERE import_id = vehicle_imports.id AND stage = candidate.stage AND status IN ('pending', 'verified')
        ), 0)
    `).bind(input.stage, input.amountMinor, eventId, input.submissionId, now, sessionId, importId, now, now, input.submissionId),
    binding.prepare(`
      INSERT INTO import_payments (
        id, reference, import_id, stage, payer, method, amount_minor, paid_at,
        backdate_reason, transaction_reference, notes, evidence_object_key, recorded_by, recorded_at
      )
      SELECT entity_id, ?, ?, ?, 'customer', ?, ?, ?, ?, ?, ?, ?, actor_id, occurred_at
      FROM business_audit_events WHERE id = ?
    `).bind(reference, importId, input.stage, input.method, input.amountMinor, paidAt, input.backdateReason ?? null,
      input.transactionReference ?? null, input.notes ?? null, evidenceKey, eventId),
  ])

  return created.meta.changes === 1
    ? { id: input.submissionId, reference, status: 'pending' as const }
    : null
}
