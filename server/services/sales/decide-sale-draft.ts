import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { decideSaleDraftSchema } from '../../../shared/validation/sale'

type Database = ReturnType<typeof drizzle>
type Decision = z.output<typeof decideSaleDraftSchema>

export async function decideSaleDraft(db: Database, sessionId: string, saleId: string, input: Decision) {
  const now = Date.now()
  const decisionId = crypto.randomUUID()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO sale_draft_decisions (id, sale_id, sale_version, kind, decision, reason, decided_by, decided_at)
      SELECT ?, sales.id, sales.version, ?, ?, ?, users.id, ?
      FROM sales
      JOIN vehicle_allocations ON vehicle_allocations.vehicle_id = sales.vehicle_id
        AND vehicle_allocations.owner_type = 'sale' AND vehicle_allocations.owner_id = sales.id
      LEFT JOIN vehicle_approved_prices ON vehicle_approved_prices.id = sales.approved_vehicle_price_id
      LEFT JOIN customer_import_final_prices ON customer_import_final_prices.id = sales.approved_import_price_id
      LEFT JOIN vehicle_imports ON vehicle_imports.id = sales.import_id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE sales.id = ? AND sales.version = ? AND sales.status = 'draft'
        AND NOT EXISTS (SELECT 1 FROM sale_confirmations WHERE sale_id = sales.id)
        AND (sales.expires_at IS NULL OR sales.expires_at > ?)
        AND (sales.import_id IS NULL OR (
          vehicle_imports.status = 'purchased' AND vehicle_imports.held_at IS NULL AND vehicle_imports.cancelled_at IS NULL
        ))
        AND (
          (? = 'manager_draft' AND sales.created_by_role = 'manager')
          OR (? = 'negotiated_price' AND sales.selling_price_minor <>
            COALESCE(vehicle_approved_prices.amount_minor, customer_import_final_prices.amount_minor))
        )
        AND NOT EXISTS (
          SELECT 1 FROM sale_draft_decisions WHERE sale_id = sales.id AND sale_version = sales.version AND kind = ?
        )
        AND users.role = 'ceo' AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.mfa_verified_at IS NOT NULL AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(decisionId, input.kind, input.decision, input.reason, now, sessionId, saleId, input.version,
      now, input.kind, input.kind, input.kind, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason, resulting_version)
      SELECT id, 'sale', sale_id, ?, decided_by, decided_at, reason, sale_version
      FROM sale_draft_decisions WHERE id = ?
    `).bind(`${input.decision}_${input.kind}`, decisionId),
  ])

  return recorded.meta.changes === 1
    ? { id: saleId, version: input.version, kind: input.kind, decision: input.decision }
    : null
}
