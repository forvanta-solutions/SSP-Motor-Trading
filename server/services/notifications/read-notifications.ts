import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

export async function readNotifications(db: Database, recipientId: string, page: number) {
  const rows = await db.$client.prepare(`
    SELECT notification.id, notification.event_type AS eventType,
      COALESCE(reservation.reference, sale.reference, sale_payment.reference, import_payment.reference, vehicle.reference) AS recordReference,
      notification.record_id AS recordId,
      COALESCE(sale_payment.sale_id, import_payment.import_id) AS targetId,
      vehicle_import.reference AS importReference, import_payment.stage AS importStage,
      notification.created_at AS createdAt, notification.read_at AS readAt,
      notification.archived_at AS archivedAt
    FROM notifications AS notification
    JOIN users AS recipient ON recipient.id = notification.recipient_id
    LEFT JOIN reservations AS reservation ON reservation.id = notification.record_id
      AND notification.event_type = 'reservation_expiry_reminder'
    LEFT JOIN sales AS sale ON sale.id = notification.record_id
      AND notification.event_type IN ('handover_review_requested', 'handover_finalization_approval_needed', 'manager_sale_draft_approval_needed')
    LEFT JOIN vehicles AS vehicle ON vehicle.id = notification.record_id
      AND notification.event_type = 'vehicle_price_approval_needed'
    LEFT JOIN sale_payments AS sale_payment ON sale_payment.id = notification.record_id
      AND notification.event_type = 'sale_payment_verification_requested'
    LEFT JOIN import_payments AS import_payment ON import_payment.id = notification.record_id
      AND notification.event_type = 'import_payment_verification_requested'
    LEFT JOIN vehicle_imports AS vehicle_import ON vehicle_import.id = import_payment.import_id
    WHERE notification.recipient_id = ? AND notification.archived_at IS NULL
      AND (notification.event_type NOT IN ('handover_review_requested', 'handover_finalization_approval_needed')
        OR recipient.role = 'ceo')
      AND (notification.event_type NOT IN ('sale_payment_verification_requested', 'import_payment_verification_requested')
        OR recipient.role IN ('ceo', 'manager'))
      AND (notification.event_type NOT IN ('vehicle_price_approval_needed', 'manager_sale_draft_approval_needed')
        OR recipient.role = 'ceo')
      AND (reservation.id IS NOT NULL OR sale.id IS NOT NULL OR sale_payment.id IS NOT NULL OR import_payment.id IS NOT NULL OR vehicle.id IS NOT NULL)
    ORDER BY notification.created_at DESC, notification.id DESC
    LIMIT 26 OFFSET ?
  `).bind(recipientId, (page - 1) * 25).all<{
    id: string, eventType: string, recordReference: string, recordId: string,
    targetId: string | null, importReference: string | null, importStage: string | null,
    createdAt: number, readAt: number | null, archivedAt: number | null
  }>()
  return { notifications: rows.results.slice(0, 25), hasNextPage: rows.results.length > 25 }
}
