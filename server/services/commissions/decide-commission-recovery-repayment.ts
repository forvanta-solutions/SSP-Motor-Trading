import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { decideCommissionRecoveryRepaymentSchema } from '../../../shared/validation/commission-recovery-repayment'

export async function decideCommissionRecoveryRepayment(
  db: ReturnType<typeof drizzle>, sessionId: string, recoveryId: string,
  repaymentId: string, input: z.output<typeof decideCommissionRecoveryRepaymentSchema>,
) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [decided] = await binding.batch([
    binding.prepare(`
      INSERT INTO commission_recovery_repayment_decisions
        (id, repayment_id, decision, reason, decided_by, decided_at)
      SELECT ?, repayment.id, ?, ?, actor.id, ?
      FROM commission_recovery_repayments AS repayment
      JOIN commission_recoveries AS recovery ON recovery.id = repayment.recovery_id
      JOIN commission_payouts AS payout ON payout.id = recovery.payout_id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE repayment.id = ? AND recovery.id = ?
        AND payout.status = 'verified' AND repayment.status = 'pending'
        AND NOT EXISTS (SELECT 1 FROM commission_recovery_repayment_decisions WHERE repayment_id = repayment.id)
        AND (? = 'reject' OR repayment.method <> 'cheque' OR repayment.cheque_cleared_at <= ?)
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
    `).bind(id, input.decision, input.reason, now, sessionId, repaymentId, recoveryId,
      input.decision, now, now, now),
    binding.prepare(`
      UPDATE commission_recovery_repayments SET status = ?
      WHERE id = ? AND status = 'pending'
        AND EXISTS (SELECT 1 FROM commission_recovery_repayment_decisions WHERE id = ?)
    `).bind(input.decision === 'verify' ? 'verified' : 'rejected', repaymentId, id),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'commission_recovery_repayment', repayment_id, 'decide_' || decision,
        decided_by, decided_at, reason
      FROM commission_recovery_repayment_decisions WHERE id = ?
    `).bind(auditId, id),
  ])
  return decided.meta.changes === 1
}
