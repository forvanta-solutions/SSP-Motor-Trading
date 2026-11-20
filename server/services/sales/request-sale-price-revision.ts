import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { requestSalePriceRevisionSchema } from '../../../shared/validation/sale'

type Database = ReturnType<typeof drizzle>
type RevisionRequest = z.output<typeof requestSalePriceRevisionSchema>

export async function requestSalePriceRevision(db: Database, sessionId: string, saleId: string, input: RevisionRequest) {
  const id = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO sale_price_revision_requests (
        id, base_invoice_version_id, selling_price_minor, down_payment_minor,
        final_settlement_source, reason, requested_by, requested_at
      )
      SELECT ?, base.id, ?, ?, ?, ?, users.id, ?
      FROM sales
      JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sales.id
      JOIN vehicle_allocations AS allocation ON allocation.vehicle_id = sales.vehicle_id
        AND allocation.owner_type = 'sale' AND allocation.owner_id = sales.id
      JOIN sale_invoices AS invoice ON invoice.sale_id = sales.id
      JOIN sale_invoice_versions AS base ON base.invoice_id = invoice.id AND base.version = ?
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE sales.id = ? AND sales.status = 'draft'
        AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
        AND NOT EXISTS (SELECT 1 FROM sale_invoice_versions WHERE invoice_id = invoice.id AND version > base.version)
        AND ? <> base.selling_price_minor AND ? <= ? - COALESCE(sales.advance_minor, 0)
        AND users.role = 'ceo' AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.mfa_verified_at IS NOT NULL AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(id, input.sellingPriceMinor, input.downPaymentMinor, input.finalSettlementSource, input.reason, now,
      input.invoiceVersion, sessionId, saleId, input.sellingPriceMinor, input.downPaymentMinor, input.sellingPriceMinor, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT request.id, 'sale', invoice.sale_id, 'request_price_revision', request.requested_by, request.requested_at, request.reason
      FROM sale_price_revision_requests AS request
      JOIN sale_invoice_versions AS base ON base.id = request.base_invoice_version_id
      JOIN sale_invoices AS invoice ON invoice.id = base.invoice_id
      WHERE request.id = ?
    `).bind(id),
  ])

  return created.meta.changes === 1 ? { id, invoiceVersion: input.invoiceVersion } : null
}
