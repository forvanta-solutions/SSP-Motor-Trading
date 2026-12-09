import { dashboardPeriodSchema } from '../../../shared/validation/dashboard-period'
import { readStaffOperationsDashboard } from '../../services/dashboards/staff-operations'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['staff'])
  const days = dashboardPeriodSchema.safeParse(getQuery(event).days ?? '30')
  if (!days.success) throw createError({ statusCode: 400, statusMessage: 'Choose a valid period' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readStaffOperationsDashboard(db, Date.now(), days.data)
})
