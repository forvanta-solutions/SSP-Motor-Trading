import { readCeoBusinessDashboard } from '../../services/dashboards/ceo-business'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo'])
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readCeoBusinessDashboard(db, Date.now())
})
