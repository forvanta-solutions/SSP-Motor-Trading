import type { StaffSalesSummary } from '../../shared/validation/sales-overview'
import { requireLocalRole } from '../utils/local-role-guard'
import { saleStatusSql } from '../utils/sale-status-sql'

// Record counts only, for staff. No prices, payments or commissions leave this endpoint.
export default defineEventHandler(async (event): Promise<StaffSalesSummary> => {
  const { db } = await requireLocalRole(event, ['staff'])
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const counts = await db.$client.prepare(`
    SELECT
      COALESCE(SUM(status = 'open'), 0) AS open,
      COALESCE(SUM(status IN ('confirmed', 'cancellation_pending')), 0) AS confirmed,
      COALESCE(SUM(status = 'completed'), 0) AS completed,
      COALESCE(SUM(status IN ('expired', 'cancelled')), 0) AS closed
    FROM (SELECT ${saleStatusSql} AS status FROM sales)
  `).bind(Date.now()).first<StaffSalesSummary>()

  return counts ?? { open: 0, confirmed: 0, completed: 0, closed: 0 }
})
