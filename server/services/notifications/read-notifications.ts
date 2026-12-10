import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function readNotifications(db: Database, recipientId: string, page: number) {
  const rows = await db.$client.prepare(`
    SELECT notification.id, notification.event_type AS eventType,
      COALESCE(reservation.reference, sale.reference) AS recordReference, notification.record_id AS recordId,
      notification.created_at AS createdAt, notification.read_at AS readAt,
      notification.archived_at AS archivedAt
    FROM notifications AS notification
    JOIN users AS recipient ON recipient.id = notification.recipient_id
    LEFT JOIN reservations AS reservation ON reservation.id = notification.record_id
      AND notification.event_type = 'reservation_expiry_reminder'
    LEFT JOIN sales AS sale ON sale.id = notification.record_id
      AND notification.event_type = 'handover_review_requested'
    WHERE notification.recipient_id = ? AND notification.archived_at IS NULL
      AND (notification.event_type <> 'handover_review_requested' OR recipient.role = 'ceo')
      AND (reservation.id IS NOT NULL OR sale.id IS NOT NULL)
    ORDER BY notification.created_at DESC, notification.id DESC
    LIMIT 26 OFFSET ?
  `).bind(recipientId, (page - 1) * 25).all<{
    id: string, eventType: string, recordReference: string, recordId: string,
    createdAt: number, readAt: number | null, archivedAt: number | null
  }>()
  return { notifications: rows.results.slice(0, 25), hasNextPage: rows.results.length > 25 }
}
