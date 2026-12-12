import { z } from 'zod'
import { readPasswordResetEmailDelivery } from '../../services/notifications/read-password-reset-email-delivery'
import { requireLocalRole } from '../../utils/local-role-guard'

const querySchema = z.object({
  page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000)).prefault('1'),
  status: z.enum(['all', 'claimed', 'accepted', 'uncertain']).prefault('uncertain'),
})

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['admin'])
  const query = querySchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid reset delivery list request' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readPasswordResetEmailDelivery(db, query.data.page, query.data.status)
})
