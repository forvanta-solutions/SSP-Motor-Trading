import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { decideCommissionPayoutSchema } from '../../../shared/validation/commission-payout'

export async function decideCommissionPayout(
  db: ReturnType<typeof drizzle>, sessionId: string, saleId: string, payoutId: string,
  input: z.output<typeof decideCommissionPayoutSchema>,
) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [decided] = await binding.batch([
    binding.prepare(`
      INSERT INTO commission_payout_decisions (id, payout_id, decision, reason, decided_by, decided_at)
      SELECT ?, payout.id, ?, ?, actor.id, ?
      FROM commission_payouts AS payout
      JOIN commission_payout_approvals AS approval ON approval.sale_id = payout.sale_id
        AND approval.approved_amount_minor = payout.amount_minor
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE payout.id = ? AND payout.sale_id = ? AND payout.status = 'pending'
        AND NOT EXISTS (SELECT 1 FROM commission_payout_decisions WHERE payout_id = payout.id)
        AND actor.role IN ('ceo', 'manager') AND actor.activated_at IS NOT NULL
        AND actor.disabled_at IS NULL AND (actor.role = 'ceo' OR actor.id <> payout.recorded_by)
        AND (actor.role <> 'ceo' OR session.mfa_verified_at IS NOT NULL)
        AND session.revoked_at IS NULL AND session.created_at <= ? AND session.expires_at > ?
    `).bind(id, input.decision, input.reason, now, sessionId, payoutId, saleId, now, now),
    binding.prepare(`
      UPDATE commission_payouts SET status = ?
      WHERE id = ? AND status = 'pending'
        AND EXISTS (SELECT 1 FROM commission_payout_decisions WHERE id = ?)
    `).bind(input.decision === 'verify' ? 'verified' : 'rejected', payoutId, id),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'commission_payout', payout_id, 'decide_' || decision, decided_by, decided_at, reason
      FROM commission_payout_decisions WHERE id = ?
    `).bind(auditId, id),
  ])
  return decided.meta.changes === 1
}
