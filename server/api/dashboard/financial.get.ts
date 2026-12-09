import { readDashboardFinancialTotals } from '../../services/dashboards/financial-totals'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readDashboardFinancialTotals(db)
})
