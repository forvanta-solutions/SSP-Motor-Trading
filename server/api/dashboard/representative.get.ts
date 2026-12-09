import { readRepresentativeDashboard } from '../../services/dashboards/representative-own'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['representative'])
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readRepresentativeDashboard(db, session.userId, Date.now())
})
