import { readManagerOperationsDashboard } from '../../services/dashboards/manager-operations'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['manager'])
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readManagerOperationsDashboard(db, Date.now())
})
