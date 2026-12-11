import { countUnreadNotifications } from '../../services/notifications/count-unread-notifications'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return { unread: await countUnreadNotifications(db, session.userId, session.role) }
})
