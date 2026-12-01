import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { decideInactiveCommissionEntitlementSchema } from '../../../shared/validation/inactive-commission-entitlement'

export async function decideInactiveEntitlement(
  db: ReturnType<typeof drizzle>, sessionId: string, saleId: string,
  input: z.output<typeof decideInactiveCommissionEntitlementSchema>,
) {
  const now = Date.now()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO inactive_commission_entitlements (
        sale_id, representative_id, decision, reason, decided_by, decided_at
      )
      SELECT sale.id, representative.id, ?, ?, ceo.id, ?
      FROM sales AS sale
      JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sale.id
        AND confirmation.commission_policy_id IS NOT NULL
      JOIN users AS representative ON representative.id = sale.representative_id
        AND representative.role = 'representative' AND representative.disabled_at IS NOT NULL
      JOIN sale_handovers AS handover ON handover.sale_id = sale.id
      JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS ceo ON ceo.id = session.user_id
      WHERE sale.id = ? AND sale.status = 'draft'
        AND NOT EXISTS (SELECT 1 FROM inactive_commission_entitlements WHERE sale_id = sale.id)
        AND ceo.role = 'ceo' AND ceo.activated_at IS NOT NULL AND ceo.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
    `).bind(input.decision, input.reason, now, sessionId, saleId, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'sale', sale_id, 'decide_inactive_commission_entitlement', decided_by, decided_at, reason
      FROM inactive_commission_entitlements WHERE sale_id = ? AND changes() = 1
    `).bind(auditId, saleId),
  ])
  return recorded.meta.changes === 1
}
