import { readAdminTechnicalDashboard } from '../../services/dashboards/admin-technical'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['admin'])
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readAdminTechnicalDashboard(db, Date.now())
})
