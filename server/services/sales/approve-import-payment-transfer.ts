import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { approveImportPaymentTransferSchema } from '../../../shared/validation/sale'
import { importPaymentNetAmountSql } from '../imports/import-payment-net-amount-sql'

type Database = ReturnType<typeof drizzle>
type Transfer = z.output<typeof approveImportPaymentTransferSchema>

export async function approveImportPaymentTransfer(db: Database, sessionId: string, saleId: string, input: Transfer) {
  const now = Date.now()
  const eventId = crypto.randomUUID()
  const selectedIds = JSON.stringify(input.paymentIds)
  const binding = db.$client

  const [approved] = await binding.batch([
    binding.prepare(`
      WITH eligible AS (
        SELECT import_payments.id, import_payments.import_id, import_payments.stage, ${importPaymentNetAmountSql} AS amount_minor
        FROM json_each(?) AS selected
        JOIN import_payments ON import_payments.id = selected.value
        JOIN import_payment_decisions AS decision ON decision.payment_id = import_payments.id
          AND decision.decision = 'verify' AND decision.receipt_reference IS NOT NULL
        WHERE import_payments.status = 'verified' AND import_payments.payer = 'customer'
          AND NOT EXISTS (SELECT 1 FROM sale_import_payment_transfers WHERE payment_id = import_payments.id)
      )
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason, resulting_version)
      SELECT ?, 'sale', sales.id, 'approve_import_payment_transfer', users.id, ?, ?, sales.version
      FROM sales
      JOIN vehicle_imports ON vehicle_imports.id = sales.import_id
      JOIN vehicle_allocations ON vehicle_allocations.vehicle_id = sales.vehicle_id
        AND vehicle_allocations.owner_type = 'sale' AND vehicle_allocations.owner_id = sales.id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE sales.id = ? AND sales.version = ? AND sales.status = 'draft'
        AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
        AND vehicle_imports.type = 'customer_specific' AND vehicle_imports.status = 'purchased'
        AND vehicle_imports.held_at IS NULL AND vehicle_imports.cancelled_at IS NULL AND vehicle_imports.released_at IS NULL
        AND users.role = 'ceo' AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.mfa_verified_at IS NOT NULL AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND ? > 0
        AND (SELECT COUNT(DISTINCT id) FROM eligible WHERE import_id = sales.import_id) = ?
        AND NOT EXISTS (
          SELECT 1 FROM eligible WHERE stage = 'down_payment'
            AND EXISTS (SELECT 1 FROM sale_confirmations WHERE sale_id = sales.id)
        )
        AND NOT EXISTS (
          SELECT 1 FROM eligible WHERE import_id = sales.import_id GROUP BY stage
          HAVING SUM(amount_minor) > CASE eligible.stage WHEN 'advance' THEN sales.advance_minor ELSE sales.down_payment_minor END
            - COALESCE((
              SELECT SUM(${importPaymentNetAmountSql}) FROM sale_import_payment_transfers AS transfer
              JOIN import_payments ON import_payments.id = transfer.payment_id
              WHERE transfer.sale_id = sales.id AND import_payments.import_id = sales.import_id
                AND import_payments.stage = eligible.stage AND import_payments.status = 'verified'
            ), 0)
        )
    `).bind(selectedIds, eventId, now, input.reason, sessionId, saleId, input.version, now, now,
      input.paymentIds.length, input.paymentIds.length),
    binding.prepare(`
      INSERT INTO sale_import_payment_transfers (payment_id, sale_id, approval_event_id)
      SELECT selected.value, audit.entity_id, audit.id
      FROM json_each(?) AS selected CROSS JOIN business_audit_events AS audit WHERE audit.id = ?
    `).bind(selectedIds, eventId),
  ])

  return approved.meta.changes === 1 ? { saleId, transferred: input.paymentIds.length } : null
}
