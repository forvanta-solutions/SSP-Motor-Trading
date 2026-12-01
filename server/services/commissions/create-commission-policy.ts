import type { drizzle } from 'drizzle-orm/d1'
import type { CommissionPolicyInput } from '../../../shared/validation/commission-policy'

export async function createCommissionPolicy(
  db: ReturnType<typeof drizzle>, sessionId: string, input: CommissionPolicyInput,
) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO commission_policies (id, version, effective_date, brackets, created_by, created_at)
      SELECT ?, COALESCE((SELECT MAX(version) FROM commission_policies), 0) + 1,
        ?, ?, users.id, ?
      FROM user_sessions AS session JOIN users ON users.id = session.user_id
      WHERE session.id = ? AND users.role = 'ceo' AND users.activated_at IS NOT NULL
        AND users.disabled_at IS NULL AND session.mfa_verified_at IS NOT NULL
        AND session.revoked_at IS NULL AND session.created_at <= ? AND session.expires_at > ?
        AND NOT EXISTS (SELECT 1 FROM commission_policies WHERE effective_date = ?)
      ON CONFLICT DO NOTHING
    `).bind(id, input.effectiveDate, JSON.stringify(input.brackets), now, sessionId, now, now, input.effectiveDate),
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version
      )
      SELECT ?, 'commission_policy', id, 'create', created_by, created_at, version
      FROM commission_policies WHERE id = ?
    `).bind(auditId, id),
  ])
  return created.meta.changes === 1 ? { id } : null
}
