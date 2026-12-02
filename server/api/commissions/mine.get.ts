import { z } from 'zod'
import { listRepresentativeCommissions } from '../../services/commissions/list-representative-commissions'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['representative'])
  const page = z.coerce.number().int().min(1).max(100000).safeParse(getQuery(event).page ?? 1)
  if (!page.success) throw createError({ statusCode: 400, statusMessage: 'Invalid page' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return listRepresentativeCommissions(db, session.userId, page.data)
})
