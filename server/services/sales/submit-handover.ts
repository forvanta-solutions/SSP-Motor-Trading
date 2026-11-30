import type { drizzle } from 'drizzle-orm/d1'

export async function submitHandover(db: ReturnType<typeof drizzle>, sessionId: string, saleId: string, version: number) {
  const now = Date.now()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [submitted] = await binding.batch([
    binding.prepare(`
      INSERT INTO sale_handover_submissions (handover_id, handover_version, submitted_by, submitted_at)
      SELECT handover.id, handover.version, users.id, ?
      FROM sale_handovers AS handover
      JOIN sales ON sales.id = handover.sale_id
      JOIN sale_confirmations ON sale_confirmations.sale_id = sales.id
      JOIN vehicles ON vehicles.id = sales.vehicle_id
      JOIN vehicle_allocations ON vehicle_allocations.vehicle_id = vehicles.id
        AND vehicle_allocations.owner_type = 'sale' AND vehicle_allocations.owner_id = sales.id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE handover.sale_id = ? AND handover.version = ? AND sales.status = 'draft'
        AND handover.branch_id = vehicles.branch_id AND vehicles.branch_arrived_at IS NOT NULL
        AND (NOT EXISTS (SELECT 1 FROM vehicle_imports WHERE vehicle_id = vehicles.id)
          OR vehicles.customs_cleared_at IS NOT NULL)
        AND handover.delivered_at IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
        AND NOT EXISTS (
          SELECT 1 FROM sale_handover_submissions
          WHERE handover_id = handover.id AND handover_version = handover.version
        )
        AND NOT EXISTS (SELECT 1 FROM json_each(handover.checklist) WHERE value = 'pending')
        AND users.role IN ('ceo', 'manager', 'staff')
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
      ON CONFLICT(handover_id) DO UPDATE SET
        handover_version = excluded.handover_version,
        submitted_by = excluded.submitted_by,
        submitted_at = excluded.submitted_at
    `).bind(now, sessionId, saleId, version, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT ?, 'handover', handover_id, 'submit_for_review', submitted_by, submitted_at, handover_version
      FROM sale_handover_submissions WHERE handover_id =
        (SELECT id FROM sale_handovers WHERE sale_id = ?) AND changes() = 1
    `).bind(auditId, saleId),
  ])
  return submitted.meta.changes === 1
}
