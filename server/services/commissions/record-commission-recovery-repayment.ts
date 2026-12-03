import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import { formatColomboDateInput } from '../../../shared/time/colombo'
import type { recordCommissionRecoveryRepaymentSchema } from '../../../shared/validation/commission-recovery-repayment'

export async function recordCommissionRecoveryRepayment(
  db: ReturnType<typeof drizzle>, sessionId: string, recoveryId: string,
  input: z.output<typeof recordCommissionRecoveryRepaymentSchema>, evidenceObjectKey: string,
) {
  const now = Date.now()
  if (input.receivedDate > formatColomboDateInput(now)) return null
  if (input.method === 'cheque' && (!input.chequeClearedDate || input.chequeClearedDate < input.receivedDate)) return null
  const receivedAt = Date.parse(`${input.receivedDate}T00:00:00+05:30`)
  const chequeClearedAt = input.method === 'cheque' && input.chequeClearedDate
    ? Date.parse(`${input.chequeClearedDate}T00:00:00+05:30`) : null
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO commission_recovery_repayments
        (id, recovery_id, amount_minor, method, received_at, cheque_cleared_at,
         transaction_reference, evidence_object_key, recorded_by, recorded_at)
      SELECT ?, recovery.id, ?, ?, ?, ?, ?, ?, actor.id, ?
      FROM commission_recoveries AS recovery
      JOIN commission_payouts AS payout ON payout.id = recovery.payout_id
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE recovery.id = ? AND payout.status = 'verified'
        AND recovery.authorized_at < ?
        AND ? <= recovery.amount_minor - COALESCE((
          SELECT SUM(previous.amount_minor) FROM commission_recovery_repayments AS previous
          WHERE previous.recovery_id = recovery.id AND previous.status IN ('pending', 'verified')
        ), 0)
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
    `).bind(id, input.amountMinor, input.method, receivedAt, chequeClearedAt,
      input.transactionReference || null, evidenceObjectKey, now, sessionId,
      recoveryId, receivedAt + 86_400_000, input.amountMinor, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'commission_recovery_repayment', id, 'record', recorded_by, recorded_at
      FROM commission_recovery_repayments WHERE id = ?
    `).bind(auditId, id),
  ])
  return recorded.meta.changes === 1 ? { id } : null
}
