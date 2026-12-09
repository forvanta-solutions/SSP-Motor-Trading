import { z } from 'zod'
import { updateNotification } from '../../services/notifications/update-notification'
import { requireLocalRole } from '../../utils/local-role-guard'

const actionSchema = z.strictObject({ action: z.enum(['read', 'archive']) })

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'notificationId'))
  const action = actionSchema.safeParse(await readBody(event))
  if (!id.success || !action.success) throw createError({ statusCode: 400, statusMessage: 'Invalid notification action' })
  if (!await updateNotification(db, session.userId, id.data, action.data.action)) {
    throw createError({ statusCode: 404, statusMessage: 'Notification not found' })
  }
  setResponseStatus(event, 204)
  return null
})
