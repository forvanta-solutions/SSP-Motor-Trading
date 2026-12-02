import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { commissionRecoverySchema } from '../../../shared/validation/commission-recovery'

export async function authorizeCommissionRecovery(
  db: ReturnType<typeof drizzle>, sessionId: string, saleId: string, payoutId: string,
  input: z.output<typeof commissionRecoverySchema>, evidenceObjectKey: string,
) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [authorized] = await binding.batch([
    binding.prepare(`
      INSERT INTO commission_recoveries
        (id, payout_id, amount_minor, reason, evidence_object_key, authorized_by, authorized_at)
      SELECT ?, payout.id, ?, ?, ?, actor.id, ?
      FROM commission_payouts AS payout
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE payout.id = ? AND payout.sale_id = ? AND payout.status = 'verified'
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
        AND ? <= payout.amount_minor - COALESCE((
          SELECT SUM(previous.amount_minor) FROM commission_recoveries AS previous
          WHERE previous.payout_id = payout.id
        ), 0)
    `).bind(id, input.amountMinor, input.reason, evidenceObjectKey, now,
      sessionId, payoutId, saleId, now, now, input.amountMinor),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, reason)
      SELECT ?, 'commission_recovery', id, 'authorize', authorized_by, authorized_at, reason
      FROM commission_recoveries WHERE id = ?
    `).bind(auditId, id),
  ])
  return authorized.meta.changes === 1 ? { id } : null
}
