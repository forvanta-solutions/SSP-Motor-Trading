import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { releaseImportSchema } from '../../../shared/validation/vehicle-import'
import { importPaymentNetAmountSql } from './import-payment-net-amount-sql'

type Database = ReturnType<typeof drizzle>
type Release = z.output<typeof releaseImportSchema>

export async function releaseCancelledCustomerImport(db: Database, sessionId: string, importId: string, input: Release) {
  const now = Date.now()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [authorized] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, reason, previous_version, resulting_version
      )
      SELECT ?, 'import', vehicle_imports.id, 'release_cancelled_customer_import', actor.id, ?, ?,
        vehicle_imports.version, vehicle_imports.version + 1
      FROM vehicle_imports
      JOIN vehicle_allocations AS allocation ON allocation.vehicle_id = vehicle_imports.vehicle_id
        AND allocation.owner_type = 'customer-import' AND allocation.owner_id = vehicle_imports.id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE vehicle_imports.id = ? AND vehicle_imports.version = ?
        AND vehicle_imports.type = 'customer_specific' AND vehicle_imports.status = 'purchased'
        AND vehicle_imports.cancelled_at IS NOT NULL AND vehicle_imports.released_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM sales WHERE import_id = vehicle_imports.id AND status = 'draft')
        AND NOT EXISTS (
          SELECT 1 FROM import_payments WHERE import_id = vehicle_imports.id
            AND (status = 'pending' OR (status = 'verified' AND ${importPaymentNetAmountSql} <> 0))
        )
        AND NOT EXISTS (
          SELECT 1 FROM payment_refunds AS refund
          JOIN import_payments ON import_payments.id = refund.import_payment_id
          LEFT JOIN payment_refund_decisions AS decision ON decision.refund_id = refund.id
          LEFT JOIN payment_refund_executions AS execution ON execution.refund_id = refund.id
          WHERE import_payments.import_id = vehicle_imports.id
            AND (decision.refund_id IS NULL OR (decision.decision = 'reject' AND execution.refund_id IS NOT NULL))
        )
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
    `).bind(auditId, now, input.reason, sessionId, importId, input.version, now, now),
    binding.prepare(`
      UPDATE vehicle_imports SET released_at = ?, version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(now, auditId),
    binding.prepare(`
      DELETE FROM vehicle_allocations
      WHERE owner_type = 'customer-import' AND (vehicle_id, owner_id) IN (
        SELECT vehicle_imports.vehicle_id, vehicle_imports.id FROM vehicle_imports
        JOIN business_audit_events AS audit ON audit.entity_id = vehicle_imports.id WHERE audit.id = ?
      )
    `).bind(auditId),
    binding.prepare(`
      UPDATE vehicles SET availability_restriction = NULL, version = version + 1
      WHERE availability_restriction = 'unavailable' AND customs_cleared_at <= branch_arrived_at AND branch_arrived_at <= ?
        AND id = (
          SELECT vehicle_imports.vehicle_id FROM vehicle_imports
          JOIN business_audit_events AS audit ON audit.entity_id = vehicle_imports.id WHERE audit.id = ?
        )
    `).bind(now, auditId),
  ])

  return authorized.meta.changes === 1 ? { id: importId, releasedAt: now, version: input.version + 1 } : null
}
