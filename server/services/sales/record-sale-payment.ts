import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { createCashSalePaymentSchema, createNonCashSalePaymentSchema } from '../../../shared/validation/sale-payment'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type SalePayment = z.output<ReturnType<typeof createCashSalePaymentSchema | typeof createNonCashSalePaymentSchema>>

export async function recordSalePayment(db: Database, sessionId: string, saleId: string, input: SalePayment, evidenceObjectKey: string | null = null) {
  if (input.method !== 'cash' && !evidenceObjectKey) return null
  const paidAt = Date.parse(`${input.paymentDate}T00:00:00+05:30`)
  const reference = await allocateReference(db, 'PAY')
  const now = Date.now()
  const eventId = crypto.randomUUID()
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      WITH candidate (sale_id, payment_id, stage, payer, amount_minor) AS (VALUES (?, ?, ?, ?, ?)),
      committed_amounts AS (
        SELECT payment.stage, payment.amount_minor FROM sale_payments AS payment
        JOIN candidate ON candidate.sale_id = payment.sale_id
        WHERE payment.status IN ('pending', 'verified')
        UNION ALL
        SELECT payment.stage, payment.amount_minor FROM sale_import_payment_transfers AS transfer
        JOIN candidate ON candidate.sale_id = transfer.sale_id
        JOIN import_payments AS payment ON payment.id = transfer.payment_id
        JOIN sales ON sales.id = transfer.sale_id AND sales.import_id = payment.import_id
        WHERE payment.status = 'verified'
      )
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'payment', candidate.payment_id, 'record_sale_payment', actor.id, ?
      FROM candidate
      JOIN sales ON sales.id = candidate.sale_id
      JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sales.id
      JOIN vehicle_allocations AS allocation ON allocation.vehicle_id = sales.vehicle_id
        AND allocation.owner_type = 'sale' AND allocation.owner_id = sales.id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE sales.status = 'draft'
        AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
        AND NOT EXISTS (SELECT 1 FROM sale_payments WHERE id = candidate.payment_id)
        AND actor.role IN ('ceo', 'manager') AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND (actor.role <> 'ceo' OR session.mfa_verified_at IS NOT NULL)
        AND session.revoked_at IS NULL AND session.created_at <= ? AND session.expires_at > ?
        AND ((candidate.stage = 'down_payment' AND candidate.payer = 'customer')
          OR (candidate.stage = 'final_balance' AND (
            sales.final_settlement_source = candidate.payer OR sales.final_settlement_source = 'both'
          )))
        AND candidate.amount_minor <= CASE candidate.stage
          WHEN 'down_payment' THEN sales.down_payment_minor
          ELSE sales.selling_price_minor - COALESCE(sales.advance_minor, 0) - sales.down_payment_minor
        END - COALESCE((SELECT SUM(amount_minor) FROM committed_amounts WHERE stage = candidate.stage), 0)
        AND candidate.amount_minor <= sales.selling_price_minor
          - COALESCE((SELECT SUM(amount_minor) FROM committed_amounts), 0)
    `).bind(saleId, input.submissionId, input.stage, input.payer, input.amountMinor, eventId, now, sessionId, now, now),
    binding.prepare(`
      INSERT INTO sale_payments (
        id, reference, sale_id, stage, payer, payer_name, method, amount_minor, paid_at,
        backdate_reason, transaction_reference, notes, evidence_object_key, recorded_by, recorded_at
      )
      SELECT entity_id, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, actor_id, occurred_at
      FROM business_audit_events WHERE id = ?
    `).bind(reference, saleId, input.stage, input.payer, input.payerName ?? null, input.method, input.amountMinor, paidAt,
      input.backdateReason ?? null, input.transactionReference ?? null, input.notes ?? null, evidenceObjectKey, eventId),
  ])

  return created.meta.changes === 1 ? { id: input.submissionId, reference, status: 'pending' as const } : null
}
