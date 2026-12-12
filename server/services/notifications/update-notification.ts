import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function updateNotification(db: Database, recipientId: string, id: string, action: 'read' | 'archive', now = Date.now()) {
  const column = action === 'read' ? 'read_at' : 'archived_at'
  const result = await db.$client.prepare(`
    UPDATE notifications SET ${column} = COALESCE(${column}, ?)
    WHERE id = ? AND recipient_id = ? AND archived_at IS NULL
      AND (event_type NOT IN ('handover_review_requested', 'handover_finalization_approval_needed') OR EXISTS (
        SELECT 1 FROM users WHERE users.id = recipient_id AND users.role = 'ceo'
      ))
      AND (event_type NOT IN ('sale_payment_verification_requested', 'import_payment_verification_requested')
        OR EXISTS (SELECT 1 FROM users WHERE users.id = recipient_id AND users.role IN ('ceo', 'manager')))
      AND (event_type NOT IN ('vehicle_price_approval_needed', 'manager_sale_draft_approval_needed')
        OR EXISTS (SELECT 1 FROM users WHERE users.id = recipient_id AND users.role = 'ceo'))
  `).bind(now, id, recipientId).run()
  return result.meta.changes === 1
}
