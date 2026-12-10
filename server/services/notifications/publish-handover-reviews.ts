import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function publishHandoverReviewNotifications(db: Database, now = Date.now()) {
  const result = await db.$client.prepare(`
    INSERT INTO notifications (id, recipient_id, event_type, event_key, record_id, created_at)
    SELECT lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2)
      || '-8' || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
      ceo.id, 'handover_review_requested', audit.id, handover.sale_id, audit.occurred_at
    FROM business_audit_events AS audit
    JOIN sale_handovers AS handover ON handover.id = audit.entity_id
    JOIN sale_handover_submissions AS submission ON submission.handover_id = handover.id
      AND submission.handover_version = audit.resulting_version
    JOIN users AS ceo ON ceo.role = 'ceo' AND ceo.activated_at IS NOT NULL AND ceo.disabled_at IS NULL
    WHERE audit.entity_type = 'handover' AND audit.action = 'submit_for_review'
      AND audit.occurred_at <= ? AND audit.occurred_at >= ?
      AND NOT EXISTS (SELECT 1 FROM sale_handover_reviews AS review
        WHERE review.handover_id = handover.id AND review.handover_version = audit.resulting_version)
    ON CONFLICT (recipient_id, event_type, event_key) DO NOTHING
  `).bind(now, now - 90 * 24 * 60 * 60 * 1000).run()
  return result.meta.changes
}
