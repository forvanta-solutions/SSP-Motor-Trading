import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

type SummaryRow = {
  activeReservations: number
  activeCustomerImports: number
  confirmedSales: number
  pendingSalePayments: number
  pendingImportPayments: number
  completedHandovers: number
  confirmationsCurrentPeriod: number
  confirmationsPreviousPeriod: number
}

const dayMs = 24 * 60 * 60 * 1000

export async function readCeoBusinessDashboard(db: Database, now: number, periodDays = 30) {
  const currentStart = now - periodDays * dayMs
  const previousStart = now - 2 * periodDays * dayMs
  const row = await db.$client.prepare(`
    SELECT
      (SELECT COUNT(*) FROM reservations
        WHERE status = 'active' AND expires_at > ?) AS activeReservations,
      (SELECT COUNT(*) FROM vehicle_imports
        WHERE type = 'customer_specific' AND status IN ('confirmed', 'purchased')
          AND cancelled_at IS NULL AND released_at IS NULL) AS activeCustomerImports,
      (SELECT COUNT(*) FROM sale_confirmations AS confirmation
        JOIN sales AS sale ON sale.id = confirmation.sale_id
        WHERE sale.status = 'draft'
          AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations AS cancellation
            WHERE cancellation.sale_id = sale.id)) AS confirmedSales,
      (SELECT COUNT(*) FROM sale_payments WHERE status = 'pending') AS pendingSalePayments,
      (SELECT COUNT(*) FROM import_payments WHERE status = 'pending') AS pendingImportPayments,
      (SELECT COUNT(*) FROM sale_handover_completions) AS completedHandovers,
      (SELECT COUNT(*) FROM sale_confirmations WHERE confirmed_at >= ? AND confirmed_at <= ?)
        AS confirmationsCurrentPeriod,
      (SELECT COUNT(*) FROM sale_confirmations WHERE confirmed_at >= ? AND confirmed_at < ?)
        AS confirmationsPreviousPeriod
  `).bind(now, currentStart, now, previousStart, currentStart).first<SummaryRow>()
  if (!row) throw new Error('CEO dashboard summary unavailable')
  return {
    activeReservations: row.activeReservations,
    activeCustomerImports: row.activeCustomerImports,
    confirmedSales: row.confirmedSales,
    pendingPaymentVerifications: row.pendingSalePayments + row.pendingImportPayments,
    completedHandovers: row.completedHandovers,
    confirmationComparison: {
      currentPeriod: row.confirmationsCurrentPeriod,
      previousPeriod: row.confirmationsPreviousPeriod,
    },
  }
}
