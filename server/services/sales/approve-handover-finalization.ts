import type { drizzle } from 'drizzle-orm/d1'

export async function approveHandoverFinalization(
  db: ReturnType<typeof drizzle>, sessionId: string, saleId: string, version: number, managerId: string,
) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [approved] = await binding.batch([
    binding.prepare(`
      INSERT INTO sale_handover_finalization_approvals (
        id, handover_id, handover_version, manager_id, approved_by, approved_at
      )
      SELECT ?, handover.id, handover.version, manager.id, ceo.id, ?
      FROM sale_handovers AS handover
      JOIN sales ON sales.id = handover.sale_id
      JOIN sale_confirmations ON sale_confirmations.sale_id = sales.id
      JOIN sale_handover_submissions AS submission ON submission.handover_id = handover.id
        AND submission.handover_version = handover.version
      JOIN sale_handover_reviews AS review ON review.handover_id = handover.id
        AND review.handover_version = handover.version AND review.decision = 'approve'
      JOIN users AS manager ON manager.id = ? AND manager.role = 'manager'
        AND manager.activated_at IS NOT NULL AND manager.disabled_at IS NULL
      JOIN user_sessions AS ceo_session ON ceo_session.id = ?
      JOIN users AS ceo ON ceo.id = ceo_session.user_id
      WHERE handover.sale_id = ? AND handover.version = ? AND sales.status = 'draft'
        AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
        AND ceo.role = 'ceo' AND ceo.activated_at IS NOT NULL AND ceo.disabled_at IS NULL
        AND ceo_session.mfa_verified_at IS NOT NULL AND ceo_session.revoked_at IS NULL
        AND ceo_session.created_at <= ? AND ceo_session.expires_at > ?
        AND NOT EXISTS (SELECT 1 FROM sale_handover_finalization_approvals AS previous
          WHERE previous.handover_id = handover.id AND previous.handover_version = handover.version
            AND previous.manager_id = manager.id)
    `).bind(id, now, managerId, sessionId, saleId, version, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (
        id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version
      )
      SELECT ?, 'handover', handover_id, 'approve_manager_finalization', approved_by,
        approved_at, handover_version
      FROM sale_handover_finalization_approvals WHERE id = ?
    `).bind(auditId, id),
  ])
  return approved.meta.changes === 1
}
