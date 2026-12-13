import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function countUnreadNotifications(db: Database, recipientId: string, role: string) {
  const row = await db.$client.prepare(`
    SELECT COUNT(*) AS unread
    FROM notifications AS notification
    WHERE notification.recipient_id = ? AND notification.read_at IS NULL AND notification.archived_at IS NULL
      AND (event_type NOT IN ('handover_review_requested', 'handover_finalization_approval_needed') OR ? = 'ceo')
      AND (event_type NOT IN ('sale_payment_verification_requested', 'import_payment_verification_requested')
        OR ? IN ('ceo', 'manager'))
      AND (event_type NOT IN ('vehicle_price_approval_needed', 'manager_sale_draft_approval_needed') OR ? = 'ceo')
      AND (
        (event_type = 'reservation_expiry_reminder' AND EXISTS
          (SELECT 1 FROM reservations WHERE reservations.id = notification.record_id))
        OR (event_type IN ('handover_review_requested', 'handover_finalization_approval_needed', 'manager_sale_draft_approval_needed')
          AND EXISTS (SELECT 1 FROM sales WHERE sales.id = notification.record_id))
        OR (event_type = 'sale_payment_verification_requested' AND EXISTS
          (SELECT 1 FROM sale_payments WHERE sale_payments.id = notification.record_id))
        OR (event_type = 'import_payment_verification_requested' AND EXISTS
          (SELECT 1 FROM import_payments WHERE import_payments.id = notification.record_id))
        OR (event_type = 'vehicle_price_approval_needed' AND EXISTS
          (SELECT 1 FROM vehicles WHERE vehicles.id = notification.record_id))
      )
  `).bind(recipientId, role, role, role).first<{ unread: number }>()
  return row?.unread ?? 0
}
