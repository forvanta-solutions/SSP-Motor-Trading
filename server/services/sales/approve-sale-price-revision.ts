import type { drizzle } from 'drizzle-orm/d1'
import { salePaymentLedgerSql } from './sale-payment-ledger-sql'

type Database = ReturnType<typeof drizzle>

export async function approveSalePriceRevision(db: Database, sessionId: string, saleId: string, requestId: string, reason: string) {
  const binding = db.$client
  const decisionId = crypto.randomUUID()
  const invoiceVersionId = crypto.randomUUID()
  const now = Date.now()
  const [approved] = await binding.batch([
    binding.prepare(`
      WITH payment_scope (sale_id) AS (VALUES (?)), ${salePaymentLedgerSql}, stage_totals AS (
        SELECT stage, SUM(amount_minor - refund_minor + correction_delta_minor) AS committed_minor,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count
        FROM payment_ledger GROUP BY stage
      )
      INSERT INTO sale_price_revision_decisions (id, request_id, decision, reason, decided_by, decided_at)
      SELECT ?, request.id, 'approve', ?, actor.id, ?
      FROM sale_price_revision_requests AS request
      JOIN sale_invoice_versions AS base ON base.id = request.base_invoice_version_id
      JOIN sale_invoice_payment_plans AS plan ON plan.invoice_version_id = base.id
      JOIN sale_invoices AS invoice ON invoice.id = base.invoice_id
      JOIN sales ON sales.id = invoice.sale_id
      JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sales.id
      JOIN vehicle_allocations AS allocation ON allocation.vehicle_id = sales.vehicle_id
        AND allocation.owner_type = 'sale' AND allocation.owner_id = sales.id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE sales.id = ? AND request.id = ? AND sales.status = 'draft' AND sales.representative_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
        AND NOT EXISTS (SELECT 1 FROM sale_price_revision_decisions WHERE request_id = request.id)
        AND NOT EXISTS (SELECT 1 FROM sale_invoice_versions WHERE invoice_id = invoice.id AND version > base.version)
        AND EXISTS (SELECT 1 FROM sale_price_revision_evidence WHERE request_id = request.id)
        AND sales.selling_price_minor = base.selling_price_minor AND request.selling_price_minor <> base.selling_price_minor
        AND request.down_payment_minor <= request.selling_price_minor - COALESCE(sales.advance_minor, 0)
        AND NOT EXISTS (
          SELECT 1 FROM sale_payments WHERE sale_id = sales.id AND stage = 'final_balance' AND status = 'pending'
            AND request.final_settlement_source NOT IN (payer, 'both')
        )
        AND NOT EXISTS (
          SELECT 1 FROM stage_totals WHERE pending_count > 0 AND committed_minor > CASE stage
            WHEN 'advance' THEN COALESCE(sales.advance_minor, 0)
            WHEN 'down_payment' THEN request.down_payment_minor
            ELSE request.selling_price_minor - COALESCE(sales.advance_minor, 0) - request.down_payment_minor END
        )
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
    `).bind(saleId, decisionId, reason, now, sessionId, saleId, requestId, now, now),
    binding.prepare(`
      INSERT INTO sale_invoice_versions (id, invoice_id, version, issued_at, issued_by, sale_reference, customer_name,
        customer_address, vehicle_make, vehicle_model, vehicle_chassis, vehicle_registration, selling_price_minor, revision_reason)
      SELECT ?, base.invoice_id, base.version + 1, decision.decided_at, decision.decided_by, base.sale_reference,
        base.customer_name, base.customer_address, base.vehicle_make, base.vehicle_model, base.vehicle_chassis,
        base.vehicle_registration, request.selling_price_minor, request.reason
      FROM sale_price_revision_decisions AS decision JOIN sale_price_revision_requests AS request ON request.id = decision.request_id
      JOIN sale_invoice_versions AS base ON base.id = request.base_invoice_version_id WHERE decision.id = ?
    `).bind(invoiceVersionId, decisionId),
    binding.prepare(`
      INSERT INTO sale_invoice_payment_plans (invoice_version_id, advance_minor, down_payment_minor, final_settlement_source)
      SELECT ?, COALESCE(sales.advance_minor, 0), request.down_payment_minor, request.final_settlement_source
      FROM sale_price_revision_decisions AS decision JOIN sale_price_revision_requests AS request ON request.id = decision.request_id
      JOIN sales ON sales.id = ? WHERE decision.id = ?
    `).bind(invoiceVersionId, saleId, decisionId),
    binding.prepare(`
      UPDATE sales SET version = version + 1, selling_price_minor = (
          SELECT selling_price_minor FROM sale_invoice_versions WHERE id = ?
        ), down_payment_minor = (SELECT down_payment_minor FROM sale_invoice_payment_plans WHERE invoice_version_id = ?),
        final_settlement_source = (SELECT final_settlement_source FROM sale_invoice_payment_plans WHERE invoice_version_id = ?)
      WHERE id = ? AND EXISTS (SELECT 1 FROM sale_price_revision_decisions WHERE id = ?)
    `).bind(invoiceVersionId, invoiceVersionId, invoiceVersionId, saleId, decisionId),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason, previous_version, resulting_version)
      SELECT ?, 'sale', sales.id, 'approve_price_revision', decision.decided_by, decision.decided_at, decision.reason,
        sales.version - 1, sales.version
      FROM sale_price_revision_decisions AS decision JOIN sales ON sales.id = ? WHERE decision.id = ?
    `).bind(crypto.randomUUID(), saleId, decisionId),
  ])

  return approved.meta.changes === 1 ? { requestId, decision: 'approve' as const } : null
}
