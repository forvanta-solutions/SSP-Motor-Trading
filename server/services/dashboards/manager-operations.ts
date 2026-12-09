import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

type SummaryRow = {
  activeReservations: number
  openEnquiries: number
  confirmedSales: number
  pendingSalePayments: number
  handoversAwaitingReview: number
  enquiriesCurrentPeriod: number
  enquiriesPreviousPeriod: number
}

const dayMs = 24 * 60 * 60 * 1000

export async function readManagerOperationsDashboard(db: Database, now: number, periodDays = 30) {
  const currentStart = now - periodDays * dayMs
  const previousStart = now - 2 * periodDays * dayMs
  const row = await db.$client.prepare(`
    SELECT
      (SELECT COUNT(*) FROM reservations
        WHERE status = 'active' AND expires_at > ?) AS activeReservations,
      (SELECT COUNT(*) FROM enquiries AS enquiry
        WHERE COALESCE((SELECT status FROM enquiry_status_events AS event
          WHERE event.enquiry_id = enquiry.id ORDER BY version DESC LIMIT 1), 'new') <> 'closed')
        AS openEnquiries,
      (SELECT COUNT(*) FROM sale_confirmations AS confirmation
        JOIN sales AS sale ON sale.id = confirmation.sale_id
        WHERE sale.status = 'draft'
          AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations AS cancellation
            WHERE cancellation.sale_id = sale.id)) AS confirmedSales,
      (SELECT COUNT(*) FROM sale_payments WHERE status = 'pending') AS pendingSalePayments,
      (SELECT COUNT(*) FROM sale_handover_submissions AS submission
        JOIN sale_handovers AS handover ON handover.id = submission.handover_id
        WHERE submission.handover_version = handover.version
          AND NOT EXISTS (SELECT 1 FROM sale_handover_reviews AS review
            WHERE review.handover_id = handover.id AND review.handover_version = handover.version)
          AND NOT EXISTS (SELECT 1 FROM sale_handover_completions AS completion
            WHERE completion.handover_id = handover.id)) AS handoversAwaitingReview,
      (SELECT COUNT(*) FROM enquiries WHERE created_at >= ? AND created_at <= ?) AS enquiriesCurrentPeriod,
      (SELECT COUNT(*) FROM enquiries WHERE created_at >= ? AND created_at < ?) AS enquiriesPreviousPeriod
  `).bind(now, currentStart, now, previousStart, currentStart).first<SummaryRow>()
  if (!row) throw new Error('Manager dashboard summary unavailable')
  return {
    activeReservations: row.activeReservations,
    openEnquiries: row.openEnquiries,
    confirmedSales: row.confirmedSales,
    pendingSalePayments: row.pendingSalePayments,
    handoversAwaitingReview: row.handoversAwaitingReview,
    enquiryComparison: {
      currentPeriod: row.enquiriesCurrentPeriod,
      previousPeriod: row.enquiriesPreviousPeriod,
    },
  }
}
