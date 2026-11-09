import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { decideImportOrderSchema } from '../../../shared/validation/vehicle-import'

type Database = ReturnType<typeof drizzle>
type OrderDecision = z.infer<typeof decideImportOrderSchema>

export async function decideImportOrder(db: Database, sessionId: string, importId: string, input: OrderDecision) {
  const binding = db.$client
  const eventId = crypto.randomUUID()
  const now = Date.now()
  const status = input.decision === 'approve' ? 'confirmed' : 'draft'
  const action = input.decision === 'approve' ? 'approve_order' : 'reject_order'

  // The unique audit event records which request passed the version and eligibility checks.
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, reason, previous_version, resulting_version
      )
      SELECT ?, 'import', vehicle_imports.id, ?, users.id, ?, ?, vehicle_imports.version, vehicle_imports.version + 1
      FROM vehicle_imports
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicle_imports.id = ?
        AND vehicle_imports.status = 'draft' AND vehicle_imports.version = ?
        AND vehicle_imports.cancelled_at IS NULL
        AND (
          vehicle_imports.type = 'company_stock'
          OR (vehicle_imports.type = 'customer_specific' AND (
            ? = 'reject'
            OR EXISTS (
              SELECT 1 FROM customer_import_terms
              JOIN customers ON customers.id = customer_import_terms.customer_id
              WHERE customer_import_terms.import_id = vehicle_imports.id
                AND customers.archived_at IS NULL AND length(trim(customers.address)) > 0
                AND EXISTS (SELECT 1 FROM customer_id_documents WHERE customer_id = customers.id)
                AND EXISTS (SELECT 1 FROM customer_import_agreements WHERE import_id = vehicle_imports.id)
            )
          ))
        )
        AND users.role = 'ceo' AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.mfa_verified_at IS NOT NULL AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(eventId, action, now, input.reason, sessionId, importId, input.version, input.decision, now, now),
    binding.prepare(`
      UPDATE vehicle_imports SET status = ?, version = version + 1
      WHERE id = ? AND EXISTS (SELECT 1 FROM business_audit_events WHERE id = ?)
    `).bind(status, importId, eventId),
  ])

  return recorded.meta.changes === 1 ? { id: importId, status, version: input.version + 1 } : null
}
