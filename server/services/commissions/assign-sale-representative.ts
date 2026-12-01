import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { assignSaleRepresentativeSchema } from '../../../shared/validation/sale-representative'

export async function assignSaleRepresentative(
  db: ReturnType<typeof drizzle>, sessionId: string, saleId: string,
  input: z.output<typeof assignSaleRepresentativeSchema>,
) {
  const now = Date.now()
  const assignmentId = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [updated] = await binding.batch([
    binding.prepare(`
      UPDATE sales SET representative_id = ?
      WHERE id = ? AND status = 'draft' AND representative_id IS ?
        AND representative_id IS NOT ?
        AND EXISTS (SELECT 1 FROM sale_confirmations AS confirmation
          WHERE confirmation.sale_id = sales.id AND (
            confirmation.commission_policy_id IS NOT NULL OR EXISTS (
              SELECT 1 FROM commission_policies AS policy
              WHERE policy.effective_date <= date(confirmation.confirmed_at / 1000, 'unixepoch', '+05:30')
            )
          ))
        AND EXISTS (SELECT 1 FROM vehicle_allocations AS allocation
          WHERE allocation.vehicle_id = sales.vehicle_id AND allocation.owner_type = 'sale'
            AND allocation.owner_id = sales.id)
        AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
        AND NOT EXISTS (SELECT 1 FROM sale_handovers AS handover
          JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
          WHERE handover.sale_id = sales.id)
        AND EXISTS (SELECT 1 FROM users AS representative
          WHERE representative.id = ? AND representative.role = 'representative'
            AND representative.activated_at IS NOT NULL AND representative.disabled_at IS NULL)
        AND EXISTS (SELECT 1 FROM user_sessions AS session
          JOIN users AS actor ON actor.id = session.user_id
          WHERE session.id = ? AND actor.role IN ('ceo', 'manager')
            AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
            AND (actor.role <> 'ceo' OR session.mfa_verified_at IS NOT NULL)
            AND session.revoked_at IS NULL AND session.created_at <= ? AND session.expires_at > ?)
    `).bind(input.representativeId, saleId, input.previousRepresentativeId,
      input.representativeId, input.representativeId, sessionId, now, now),
    binding.prepare(`
      INSERT INTO sale_representative_assignments (
        id, sale_id, previous_representative_id, representative_id, reason, assigned_by, assigned_at
      )
      SELECT ?, sale.id, ?, ?, ?, actor.id, ?
      FROM sales AS sale JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE sale.id = ? AND changes() = 1
    `).bind(assignmentId, input.previousRepresentativeId, input.representativeId,
      input.reason, now, sessionId, saleId),
    binding.prepare(`
      UPDATE sale_confirmations SET commission_policy_id = (
        SELECT policy.id FROM commission_policies AS policy
        WHERE policy.effective_date <= date(sale_confirmations.confirmed_at / 1000, 'unixepoch', '+05:30')
        ORDER BY policy.effective_date DESC LIMIT 1
      )
      WHERE sale_id = ? AND commission_policy_id IS NULL
        AND EXISTS (SELECT 1 FROM sale_representative_assignments WHERE id = ?)
    `).bind(saleId, assignmentId),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'sale', sale_id, 'assign_representative', assigned_by, assigned_at, reason
      FROM sale_representative_assignments WHERE id = ?
    `).bind(auditId, assignmentId),
  ])
  return updated.meta.changes === 1
}
