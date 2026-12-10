import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function publishHandoverFinalizationApprovalNotifications(db: Database, now = Date.now()) {
  const result = await db.$client.prepare(`
    INSERT INTO notifications (id, recipient_id, event_type, event_key, record_id, created_at)
    SELECT lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2)
      || '-8' || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
      ceo.id, 'handover_finalization_approval_needed', review.id, handover.sale_id, review.reviewed_at
    FROM sale_handover_reviews AS review
    JOIN users AS reviewer ON reviewer.id = review.reviewed_by AND reviewer.role = 'manager'
    JOIN sale_handovers AS handover ON handover.id = review.handover_id
      AND handover.version = review.handover_version
    JOIN sales AS sale ON sale.id = handover.sale_id AND sale.status = 'draft'
    JOIN users AS ceo ON ceo.role = 'ceo' AND ceo.activated_at IS NOT NULL AND ceo.disabled_at IS NULL
    WHERE review.decision = 'approve' AND review.reviewed_at BETWEEN ? AND ?
      AND NOT EXISTS (SELECT 1 FROM sale_handover_finalization_approvals AS approval
        WHERE approval.handover_id = handover.id AND approval.handover_version = handover.version
          AND approval.manager_id = review.reviewed_by)
      AND NOT EXISTS (SELECT 1 FROM sale_handover_completions AS completion
        WHERE completion.handover_id = handover.id)
    ON CONFLICT (recipient_id, event_type, event_key) DO NOTHING
  `).bind(now - 90 * 24 * 60 * 60 * 1000, now).run()
  return result.meta.changes
}
