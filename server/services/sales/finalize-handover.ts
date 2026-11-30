import type { drizzle } from 'drizzle-orm/d1'
import { salePaymentLedgerSql } from './sale-payment-ledger-sql'

export async function finalizeHandover(db: ReturnType<typeof drizzle>, sessionId: string, saleId: string, version: number) {
  const now = Date.now()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [completed] = await binding.batch([
    binding.prepare(`
      INSERT INTO sale_handover_completions (handover_id, handover_version, reference, finalized_by, finalized_at)
      WITH payment_scope (sale_id) AS (VALUES (?)), ${salePaymentLedgerSql},
      verified AS (
        SELECT stage, amount_minor - refund_minor + correction_delta_minor AS net_minor
        FROM payment_ledger WHERE status = 'verified'
      ), totals AS (
        SELECT COALESCE(SUM(CASE WHEN stage = 'advance' THEN net_minor END), 0) AS advance_minor,
          COALESCE(SUM(CASE WHEN stage = 'down_payment' THEN net_minor END), 0) AS down_payment_minor,
          COALESCE(SUM(CASE WHEN stage = 'final_balance' THEN net_minor END), 0) AS final_balance_minor,
          COALESCE(SUM(net_minor), 0) AS total_minor
        FROM verified
      )
      SELECT handover.id, handover.version, 'HND' || substr(sale.reference, 4), actor.id, ?
      FROM sales AS sale
      JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sale.id
      JOIN vehicles AS vehicle ON vehicle.id = sale.vehicle_id
      JOIN vehicle_allocations AS allocation ON allocation.vehicle_id = vehicle.id
        AND allocation.owner_type = 'sale' AND allocation.owner_id = sale.id
      JOIN sale_handovers AS handover ON handover.sale_id = sale.id
        AND handover.branch_id = vehicle.branch_id
      JOIN sale_handover_submissions AS submission ON submission.handover_id = handover.id
        AND submission.handover_version = handover.version
      JOIN sale_handover_reviews AS review ON review.handover_id = handover.id
        AND review.handover_version = handover.version AND review.decision = 'approve'
      JOIN user_sessions AS actor_session ON actor_session.id = ?
      JOIN users AS actor ON actor.id = actor_session.user_id
      CROSS JOIN totals
      WHERE sale.id = ? AND sale.status = 'draft' AND handover.version = ?
        AND NOT EXISTS (SELECT 1 FROM sale_handover_completions WHERE handover_id = handover.id)
        AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sale.id)
        AND vehicle.branch_arrived_at IS NOT NULL AND handover.delivered_at IS NOT NULL
        AND (NOT EXISTS (SELECT 1 FROM vehicle_imports WHERE vehicle_id = vehicle.id)
          OR vehicle.customs_cleared_at IS NOT NULL)
        AND (sale.import_id IS NULL OR EXISTS (
          SELECT 1 FROM vehicle_imports AS linked_import
          WHERE linked_import.id = sale.import_id AND linked_import.type = 'customer_specific'
            AND linked_import.status = 'purchased' AND linked_import.cancelled_at IS NULL
            AND linked_import.held_at IS NULL AND linked_import.released_at IS NULL
        ))
        AND NOT EXISTS (SELECT 1 FROM json_each(handover.checklist) WHERE value = 'pending')
        AND totals.advance_minor = COALESCE(sale.advance_minor, 0)
        AND totals.down_payment_minor = sale.down_payment_minor
        AND totals.final_balance_minor = sale.selling_price_minor
          - COALESCE(sale.advance_minor, 0) - sale.down_payment_minor
        AND totals.total_minor = sale.selling_price_minor
        AND actor.role IN ('ceo', 'manager') AND actor.activated_at IS NOT NULL
        AND actor.disabled_at IS NULL AND actor_session.revoked_at IS NULL
        AND actor_session.created_at <= ? AND actor_session.expires_at > ?
        AND (actor.role <> 'ceo' OR actor_session.mfa_verified_at IS NOT NULL)
        AND (actor.role = 'ceo' OR EXISTS (
          SELECT 1 FROM sale_handover_finalization_approvals AS approval
          WHERE approval.handover_id = handover.id AND approval.handover_version = handover.version
            AND approval.manager_id = actor.id
        ))
    `).bind(saleId, now, sessionId, saleId, version, now, now),
    binding.prepare(`
      UPDATE vehicle_imports SET released_at = ?, tracking_revoked_at = COALESCE(tracking_revoked_at, ?),
        version = version + 1
      WHERE id = (SELECT sale.import_id FROM sales AS sale WHERE sale.id = ?)
        AND type = 'customer_specific' AND released_at IS NULL
        AND EXISTS (SELECT 1 FROM sale_handover_completions AS completion
          JOIN sale_handovers AS handover ON handover.id = completion.handover_id
          WHERE handover.sale_id = ? AND completion.finalized_at = ?)
    `).bind(now, now, saleId, saleId, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT ?, 'handover', handover.id, 'finalize', completion.finalized_by,
        completion.finalized_at, completion.handover_version
      FROM sale_handover_completions AS completion
      JOIN sale_handovers AS handover ON handover.id = completion.handover_id
      WHERE handover.sale_id = ? AND completion.finalized_at = ?
    `).bind(auditId, saleId, now),
  ])
  return completed.meta.changes === 1
}
