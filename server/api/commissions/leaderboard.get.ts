import { z } from 'zod'
import { listRepresentativeLeaderboard } from '../../services/commissions/list-representative-leaderboard'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'representative'])
  const page = z.coerce.number().int().min(1).max(100000).safeParse(getQuery(event).page ?? 1)
  if (!page.success) throw createError({ statusCode: 400, statusMessage: 'Invalid page' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return listRepresentativeLeaderboard(db, page.data)
})
