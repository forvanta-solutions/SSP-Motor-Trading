import type { drizzle } from 'drizzle-orm/d1'
import { salePaymentLedgerSql } from './sale-payment-ledger-sql'

type Database = ReturnType<typeof drizzle>

const cancellationSettlementSql = `
  SELECT
    EXISTS (SELECT 1 FROM payment_ledger WHERE status = 'pending') AS pendingPayments,
    EXISTS (SELECT 1 FROM payment_ledger WHERE status = 'verified'
      AND amount_minor - refund_minor + correction_delta_minor <> 0) AS unsettledPayments,
    EXISTS (
      SELECT 1 FROM payment_refunds AS refund
      JOIN originals AS original ON refund.sale_payment_id = original.sale_payment_id
        OR refund.import_payment_id = original.import_payment_id
      LEFT JOIN payment_refund_decisions AS decision ON decision.refund_id = refund.id
      LEFT JOIN payment_refund_executions AS execution ON execution.refund_id = refund.id
      WHERE decision.refund_id IS NULL OR (decision.decision = 'reject' AND execution.refund_id IS NOT NULL)
    ) AS unresolvedRefunds
`

type CancellationSettlementRow = { pendingPayments: number, unsettledPayments: number, unresolvedRefunds: number }

export async function readSaleCancellationSettlement(db: Database, saleId: string) {
  const row: CancellationSettlementRow | null = await db.$client.prepare(`
    WITH payment_scope (sale_id) AS (VALUES (?)), ${salePaymentLedgerSql}
    ${cancellationSettlementSql}
  `).bind(saleId).first<CancellationSettlementRow>()
  if (!row) throw new Error('Could not check cancellation settlement')
  return {
    pendingPayments: Boolean(row.pendingPayments),
    unsettledPayments: Boolean(row.unsettledPayments),
    unresolvedRefunds: Boolean(row.unresolvedRefunds),
  }
}

export async function finalizeSaleCancellation(db: Database, sessionId: string, saleId: string) {
  const binding = db.$client
  const auditId = crypto.randomUUID()
  const now = Date.now()
  const [finalized, , , released] = await binding.batch([
    binding.prepare(`
      WITH payment_scope (sale_id) AS (VALUES (?)), ${salePaymentLedgerSql}, settlement AS (${cancellationSettlementSql})
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'sale', sales.id, 'finalize_confirmed_cancellation', actor.id, ?
      FROM sales
      CROSS JOIN settlement
      JOIN sale_cancellation_authorizations AS authorization ON authorization.sale_id = sales.id
      JOIN vehicle_allocations AS allocation ON allocation.vehicle_id = sales.vehicle_id
        AND allocation.owner_type = 'sale' AND allocation.owner_id = sales.id
      LEFT JOIN vehicle_imports AS linked_import ON linked_import.id = sales.import_id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE sales.id = ? AND sales.status = 'draft'
        AND (sales.import_id IS NULL OR (
          linked_import.vehicle_id = sales.vehicle_id AND linked_import.type = 'customer_specific'
          AND linked_import.status = 'purchased' AND linked_import.released_at IS NULL
        ))
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
        AND settlement.pendingPayments = 0 AND settlement.unsettledPayments = 0 AND settlement.unresolvedRefunds = 0
    `).bind(saleId, auditId, now, sessionId, saleId, now, now),
    binding.prepare(`
      UPDATE sales SET status = 'cancelled'
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(auditId),
    binding.prepare(`
      UPDATE vehicle_allocations SET owner_type = 'customer-import', owner_id = (
        SELECT import_id FROM sales WHERE id = vehicle_allocations.owner_id
      )
      WHERE owner_type = 'sale' AND (vehicle_id, owner_id) IN (
        SELECT sales.vehicle_id, sales.id FROM sales
        JOIN business_audit_events AS audit ON audit.entity_id = sales.id
        WHERE audit.id = ? AND sales.import_id IS NOT NULL
      )
    `).bind(auditId),
    binding.prepare(`
      DELETE FROM vehicle_allocations
      WHERE owner_type = 'sale' AND (vehicle_id, owner_id) IN (
        SELECT sales.vehicle_id, sales.id FROM sales
        JOIN business_audit_events AS audit ON audit.entity_id = sales.id
        WHERE audit.id = ? AND sales.import_id IS NULL
      )
    `).bind(auditId),
  ])

  return finalized.meta.changes === 1 ? { saleId, status: 'cancelled' as const, vehicleReleased: released.meta.changes === 1 } : null
}
