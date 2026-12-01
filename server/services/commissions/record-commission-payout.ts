import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { recordCommissionPayoutSchema } from '../../../shared/validation/commission-payout'
import { formatColomboDateInput } from '../../../shared/time/colombo'
import { allocateReference } from '../references/allocate-reference'

export async function recordCommissionPayout(
  db: ReturnType<typeof drizzle>, sessionId: string, saleId: string,
  input: z.output<typeof recordCommissionPayoutSchema>, evidenceObjectKey: string,
) {
  const now = Date.now()
  if (input.paymentDate > formatColomboDateInput(now)) return null
  const paidAt = Date.parse(`${input.paymentDate}T00:00:00+05:30`)
  const reference = await allocateReference(db, 'COM', now)
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO commission_payouts (
        id, reference, sale_id, amount_minor, method, paid_at, transaction_reference,
        evidence_object_key, recorded_by, recorded_at
      )
      SELECT ?, ?, approval.sale_id, approval.approved_amount_minor, ?, ?, ?, ?, actor.id, ?
      FROM commission_payout_approvals AS approval
      JOIN sales AS sale ON sale.id = approval.sale_id AND sale.representative_id = approval.representative_id
        AND sale.selling_price_minor = approval.selling_price_minor
      JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sale.id
        AND confirmation.commission_policy_id = approval.policy_id
      JOIN sale_handovers AS handover ON handover.sale_id = sale.id
      JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
      JOIN users AS representative ON representative.id = approval.representative_id
      LEFT JOIN inactive_commission_entitlements AS entitlement ON entitlement.sale_id = sale.id
        AND entitlement.representative_id = representative.id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE sale.id = ? AND sale.status = 'draft' AND approval.approved_amount_minor > 0
        AND ? < ? AND approval.approved_at < ?
        AND (entitlement.decision = 'preserve' OR
          (representative.disabled_at IS NULL AND entitlement.decision IS NULL))
        AND NOT EXISTS (SELECT 1 FROM commission_payouts AS previous
          WHERE previous.sale_id = sale.id AND previous.status IN ('pending', 'verified'))
        AND actor.role IN ('ceo', 'manager') AND actor.activated_at IS NOT NULL
        AND actor.disabled_at IS NULL AND (actor.role <> 'ceo' OR session.mfa_verified_at IS NOT NULL)
        AND session.revoked_at IS NULL AND session.created_at <= ? AND session.expires_at > ?
      ON CONFLICT DO NOTHING
    `).bind(id, reference, input.method, paidAt, input.transactionReference || null,
      evidenceObjectKey, now, sessionId, saleId, paidAt, now + 86_400_000,
      paidAt + 86_400_000, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'commission_payout', id, 'record', recorded_by, recorded_at
      FROM commission_payouts WHERE id = ?
    `).bind(auditId, id),
  ])
  return recorded.meta.changes === 1 ? { id, reference } : null
}
