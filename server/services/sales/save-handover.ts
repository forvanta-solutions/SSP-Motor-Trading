import type { drizzle } from 'drizzle-orm/d1'
import type { SaveHandover } from '../../../shared/validation/handover'

export async function saveHandover(db: ReturnType<typeof drizzle>, sessionId: string, saleId: string, input: SaveHandover) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [saved] = await binding.batch([
    binding.prepare(`
      INSERT INTO sale_handovers (
        id, sale_id, branch_id, version, collector_name, collector_id, collector_phone,
        collector_relationship, mileage, delivered_at, checklist, saved_by, saved_at
      )
      SELECT ?, sales.id, vehicles.branch_id, ?, ?, COALESCE(?, draft.collector_id), ?, ?, ?, ?, ?, users.id, ?
      FROM sales
      JOIN sale_confirmations ON sale_confirmations.sale_id = sales.id
      JOIN vehicles ON vehicles.id = sales.vehicle_id
      JOIN vehicle_allocations ON vehicle_allocations.vehicle_id = sales.vehicle_id
        AND vehicle_allocations.owner_type = 'sale' AND vehicle_allocations.owner_id = sales.id
      LEFT JOIN sale_handovers AS draft ON draft.sale_id = sales.id
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE sales.id = ? AND sales.status = 'draft' AND COALESCE(draft.version, 0) = ?
        AND COALESCE(?, draft.collector_id) IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
        AND NOT EXISTS (
          SELECT 1 FROM sale_handover_submissions AS submission
          WHERE submission.handover_id = draft.id AND submission.handover_version = draft.version
            AND NOT EXISTS (
              SELECT 1 FROM sale_handover_reviews AS review
              WHERE review.handover_id = draft.id AND review.handover_version = draft.version
                AND review.decision = 'reject'
            )
        )
        AND users.role IN ('ceo', 'manager', 'staff')
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND user_sessions.revoked_at IS NULL AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
      ON CONFLICT(sale_id) DO UPDATE SET
        branch_id = excluded.branch_id, version = excluded.version, collector_name = excluded.collector_name,
        collector_id = excluded.collector_id, collector_phone = excluded.collector_phone,
        collector_relationship = excluded.collector_relationship, mileage = excluded.mileage,
        delivered_at = excluded.delivered_at, checklist = excluded.checklist,
        saved_by = excluded.saved_by, saved_at = excluded.saved_at
    `).bind(id, input.version + 1, input.collectorName, input.collectorId ?? null, input.collectorPhone,
      input.collectorRelationship, input.mileage, input.deliveredAt === null ? null : Date.parse(input.deliveredAt),
      JSON.stringify(input.checklist), now, sessionId, saleId, input.version, input.collectorId ?? null, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, previous_version, resulting_version)
      SELECT ?, 'handover', id, 'save_preparation', saved_by, saved_at, NULLIF(?, 0), version
      FROM sale_handovers WHERE sale_id = ? AND changes() = 1
    `).bind(auditId, input.version, saleId),
  ])
  return saved.meta.changes === 1 ? { version: input.version + 1 } : null
}
