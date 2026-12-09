import { dashboardPeriodSchema } from '../../../shared/validation/dashboard-period'
import { readRepresentativeDashboard } from '../../services/dashboards/representative-own'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['representative'])
  const days = dashboardPeriodSchema.safeParse(getQuery(event).days ?? '30')
  if (!days.success) throw createError({ statusCode: 400, statusMessage: 'Choose a valid period' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readRepresentativeDashboard(db, session.userId, Date.now(), days.data)
})
