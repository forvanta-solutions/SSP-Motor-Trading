import type { drizzle } from 'drizzle-orm/d1'
import { readSaleCommission } from './read-sale-commission'

export async function approveCommissionPayout(db: ReturnType<typeof drizzle>, sessionId: string, saleId: string) {
  const commission = await readSaleCommission(db, saleId)
  if (!commission || commission.status !== 'earned') return null
  const now = Date.now()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [approved] = await binding.batch([
    binding.prepare(`
      INSERT INTO commission_payout_approvals (
        sale_id, representative_id, policy_id, selling_price_minor,
        approved_amount_minor, approved_by, approved_at
      )
      SELECT sale.id, sale.representative_id, confirmation.commission_policy_id,
        sale.selling_price_minor, ?, ceo.id, ?
      FROM sales AS sale
      JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sale.id
      JOIN commission_policies AS policy ON policy.id = confirmation.commission_policy_id
      JOIN users AS representative ON representative.id = sale.representative_id
      JOIN sale_handovers AS handover ON handover.sale_id = sale.id
      JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
      LEFT JOIN inactive_commission_entitlements AS entitlement ON entitlement.sale_id = sale.id
        AND entitlement.representative_id = representative.id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS ceo ON ceo.id = session.user_id
      WHERE sale.id = ? AND sale.status = 'draft'
        AND sale.representative_id = ? AND confirmation.commission_policy_id = ?
        AND sale.selling_price_minor = ?
        AND NOT EXISTS (SELECT 1 FROM commission_payout_approvals WHERE sale_id = sale.id)
        AND (entitlement.decision = 'preserve' OR
          (representative.disabled_at IS NULL AND entitlement.decision IS NULL))
        AND ceo.role = 'ceo' AND ceo.activated_at IS NOT NULL AND ceo.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
    `).bind(commission.amountMinor, now, sessionId, saleId,
      commission.representativeId, commission.policyId, commission.sellingPriceMinor, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'sale', sale_id, 'approve_commission_payout', approved_by, approved_at
      FROM commission_payout_approvals WHERE sale_id = ? AND changes() = 1
    `).bind(auditId, saleId),
  ])
  return approved.meta.changes === 1 ? { amountMinor: commission.amountMinor } : null
}
