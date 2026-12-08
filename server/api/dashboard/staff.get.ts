import { readStaffOperationsDashboard } from '../../services/dashboards/staff-operations'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['staff'])
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readStaffOperationsDashboard(db, Date.now())
})
