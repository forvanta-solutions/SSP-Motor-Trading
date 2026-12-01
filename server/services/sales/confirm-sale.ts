import type { drizzle } from 'drizzle-orm/d1'
import { allocateReference } from '../references/allocate-reference'
import { importPaymentNetAmountSql } from '../imports/import-payment-net-amount-sql'
import { formatColomboDateInput } from '../../../shared/time/colombo'

type Database = ReturnType<typeof drizzle>

export async function confirmSale(db: Database, sessionId: string, saleId: string, version: number) {
  const now = Date.now()
  const confirmationDate = formatColomboDateInput(now)
  const invoiceReference = await allocateReference(db, 'INV', now)
  const auditId = crypto.randomUUID()
  const invoiceId = crypto.randomUUID()
  const invoiceVersionId = crypto.randomUUID()
  const binding = db.$client
  const [confirmed] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT ?, 'sale', sales.id, 'confirm', users.id, ?, sales.version
      FROM sales
      JOIN customers ON customers.id = sales.customer_id
      JOIN vehicles ON vehicles.id = sales.vehicle_id
      JOIN vehicle_allocations ON vehicle_allocations.vehicle_id = sales.vehicle_id
        AND vehicle_allocations.owner_type = 'sale' AND vehicle_allocations.owner_id = sales.id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      LEFT JOIN vehicle_imports AS linked_import ON linked_import.id = sales.import_id
      LEFT JOIN vehicle_approved_prices ON vehicle_approved_prices.id = sales.approved_vehicle_price_id
      LEFT JOIN customer_import_final_prices ON customer_import_final_prices.id = sales.approved_import_price_id
      WHERE sales.id = ? AND sales.version = ? AND sales.status = 'draft'
        AND (sales.expires_at IS NULL OR sales.expires_at > ?)
        AND NOT EXISTS (SELECT 1 FROM sale_confirmations WHERE sale_id = sales.id)
        AND users.role IN ('ceo', 'manager') AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
        AND customers.archived_at IS NULL AND length(trim(customers.address)) > 0
        AND EXISTS (SELECT 1 FROM customer_id_documents WHERE customer_id = customers.id)
        AND length(trim(vehicles.chassis)) > 0 AND vehicles.branch_arrived_at <= ?
        AND (NOT EXISTS (SELECT 1 FROM vehicle_imports WHERE vehicle_id = vehicles.id)
          OR vehicles.customs_cleared_at <= vehicles.branch_arrived_at)
        AND (sales.representative_id IS NULL OR EXISTS (
          SELECT 1 FROM commission_policies WHERE effective_date <= ?
        ))
        AND sales.down_payment_minor BETWEEN 1 AND sales.selling_price_minor - COALESCE(sales.advance_minor, 0)
        AND EXISTS (
          SELECT 1 FROM sale_agreements WHERE sale_id = sales.id AND sale_version = sales.version
            AND upload_version = (SELECT MAX(upload_version) FROM sale_agreements WHERE sale_id = sales.id)
        )
        AND (sales.created_by_role <> 'manager' OR EXISTS (
          SELECT 1 FROM sale_draft_decisions WHERE sale_id = sales.id AND sale_version = sales.version
            AND kind = 'manager_draft' AND decision = 'approve'
        ))
        AND (sales.selling_price_minor = COALESCE(vehicle_approved_prices.amount_minor, customer_import_final_prices.amount_minor)
          OR EXISTS (
            SELECT 1 FROM sale_draft_decisions WHERE sale_id = sales.id AND sale_version = sales.version
              AND kind = 'negotiated_price' AND decision = 'approve'
          ))
        AND (sales.import_id IS NULL OR (
          linked_import.vehicle_id = sales.vehicle_id AND linked_import.type = 'customer_specific'
          AND linked_import.status = 'purchased' AND linked_import.held_at IS NULL
          AND linked_import.cancelled_at IS NULL AND linked_import.released_at IS NULL
          AND sales.advance_minor = COALESCE((
            SELECT SUM(${importPaymentNetAmountSql}) FROM sale_import_payment_transfers AS transfer
            JOIN import_payments ON import_payments.id = transfer.payment_id
            WHERE transfer.sale_id = sales.id AND import_payments.import_id = sales.import_id
              AND import_payments.stage = 'advance' AND import_payments.status = 'verified'
          ), 0)
          AND sales.down_payment_minor >= COALESCE((
            SELECT SUM(${importPaymentNetAmountSql}) FROM sale_import_payment_transfers AS transfer
            JOIN import_payments ON import_payments.id = transfer.payment_id
            WHERE transfer.sale_id = sales.id AND import_payments.import_id = sales.import_id
              AND import_payments.stage = 'down_payment' AND import_payments.status = 'verified'
          ), 0)
          AND NOT EXISTS (
            SELECT 1 FROM import_payments AS payment
            WHERE payment.import_id = sales.import_id AND payment.status = 'verified'
              AND NOT EXISTS (
                SELECT 1 FROM sale_import_payment_transfers
                WHERE payment_id = payment.id AND sale_id = sales.id
              )
          )
        ))
    `).bind(auditId, now, sessionId, saleId, version, now, now, now, now, confirmationDate),
    binding.prepare(`
      INSERT INTO sale_confirmations (sale_id, confirmed_by, confirmed_at, commission_policy_id)
      SELECT entity_id, actor_id, occurred_at, (
        SELECT id FROM commission_policies WHERE effective_date <= ?
        ORDER BY effective_date DESC LIMIT 1
      ) FROM business_audit_events WHERE id = ?
    `).bind(confirmationDate, auditId),
    binding.prepare(`
      INSERT INTO sale_invoices (id, sale_id, reference)
      SELECT ?, entity_id, ? FROM business_audit_events WHERE id = ?
    `).bind(invoiceId, invoiceReference, auditId),
    binding.prepare(`
      INSERT INTO sale_invoice_versions (
        id, invoice_id, version, issued_at, issued_by, sale_reference, customer_name, customer_address,
        vehicle_make, vehicle_model, vehicle_chassis, vehicle_registration, selling_price_minor
      )
      SELECT ?, invoice.id, 1, audit.occurred_at, audit.actor_id, sales.reference, customers.name, customers.address,
        vehicles.make, vehicles.model, vehicles.chassis, vehicles.registration, sales.selling_price_minor
      FROM business_audit_events AS audit
      JOIN sales ON sales.id = audit.entity_id
      JOIN sale_invoices AS invoice ON invoice.sale_id = sales.id
      JOIN customers ON customers.id = sales.customer_id
      JOIN vehicles ON vehicles.id = sales.vehicle_id
      WHERE audit.id = ?
    `).bind(invoiceVersionId, auditId),
    binding.prepare(`
      INSERT INTO sale_invoice_payment_plans (invoice_version_id, advance_minor, down_payment_minor, final_settlement_source)
      SELECT version.id, COALESCE(sales.advance_minor, 0), sales.down_payment_minor, sales.final_settlement_source
      FROM sale_invoice_versions AS version
      JOIN sale_invoices AS invoice ON invoice.id = version.invoice_id
      JOIN sales ON sales.id = invoice.sale_id
      WHERE version.id = ?
    `).bind(invoiceVersionId),
  ])

  return confirmed.meta.changes === 1 ? { saleId, invoiceReference } : null
}
