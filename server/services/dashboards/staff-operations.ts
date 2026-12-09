import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

type SummaryRow = {
  openEnquiries: number
  appointmentRequestsWithoutDecision: number
  activeReservations: number
  activeImports: number
  handoverCases: number
  enquiriesCurrentPeriod: number
  enquiriesPreviousPeriod: number
}

const dayMs = 24 * 60 * 60 * 1000

export async function readStaffOperationsDashboard(db: Database, now: number, periodDays = 30) {
  const currentStart = now - periodDays * dayMs
  const previousStart = now - 2 * periodDays * dayMs
  const row = await db.$client.prepare(`
    SELECT
      (SELECT COUNT(*) FROM enquiries AS enquiry
        WHERE COALESCE((SELECT status FROM enquiry_status_events AS event
          WHERE event.enquiry_id = enquiry.id ORDER BY version DESC LIMIT 1), 'new') <> 'closed')
        AS openEnquiries,
      (SELECT COUNT(*) FROM appointment_requests AS appointment
        WHERE NOT EXISTS (SELECT 1 FROM appointment_decisions AS decision
          WHERE decision.enquiry_id = appointment.enquiry_id)) AS appointmentRequestsWithoutDecision,
      (SELECT COUNT(*) FROM reservations
        WHERE status = 'active' AND expires_at > ?) AS activeReservations,
      (SELECT COUNT(*) FROM vehicle_imports
        WHERE cancelled_at IS NULL AND released_at IS NULL) AS activeImports,
      (SELECT COUNT(*) FROM sale_confirmations AS confirmation
        JOIN sales AS sale ON sale.id = confirmation.sale_id
        WHERE sale.status = 'draft'
          AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations AS cancellation
            WHERE cancellation.sale_id = sale.id)
          AND NOT EXISTS (SELECT 1 FROM sale_handovers AS handover
            JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
            WHERE handover.sale_id = sale.id)) AS handoverCases,
      (SELECT COUNT(*) FROM enquiries WHERE created_at >= ? AND created_at <= ?) AS enquiriesCurrentPeriod,
      (SELECT COUNT(*) FROM enquiries WHERE created_at >= ? AND created_at < ?) AS enquiriesPreviousPeriod
  `).bind(now, currentStart, now, previousStart, currentStart).first<SummaryRow>()
  if (!row) throw new Error('Staff dashboard summary unavailable')
  return {
    openEnquiries: row.openEnquiries,
    appointmentRequestsWithoutDecision: row.appointmentRequestsWithoutDecision,
    activeReservations: row.activeReservations,
    activeImports: row.activeImports,
    handoverCases: row.handoverCases,
    enquiryComparison: {
      currentPeriod: row.enquiriesCurrentPeriod,
      previousPeriod: row.enquiriesPreviousPeriod,
    },
  }
}
