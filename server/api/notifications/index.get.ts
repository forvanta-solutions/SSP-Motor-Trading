import { z } from 'zod'
import { readNotifications } from '../../services/notifications/read-notifications'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000))

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const page = pageSchema.safeParse(getQuery(event).page ?? '1')
  if (!page.success) throw createError({ statusCode: 400, statusMessage: 'Invalid notification page' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readNotifications(db, session.userId, page.data)
})
