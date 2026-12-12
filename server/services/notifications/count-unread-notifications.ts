import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function countUnreadNotifications(db: Database, recipientId: string, role: string) {
  const row = await db.$client.prepare(`
    SELECT COUNT(*) AS unread
    FROM notifications
    WHERE recipient_id = ? AND read_at IS NULL AND archived_at IS NULL
      AND (event_type NOT IN ('handover_review_requested', 'handover_finalization_approval_needed') OR ? = 'ceo')
      AND (event_type NOT IN ('sale_payment_verification_requested', 'import_payment_verification_requested')
        OR ? IN ('ceo', 'manager'))
      AND (event_type NOT IN ('vehicle_price_approval_needed', 'manager_sale_draft_approval_needed') OR ? = 'ceo')
  `).bind(recipientId, role, role, role).first<{ unread: number }>()
  return row?.unread ?? 0
}
