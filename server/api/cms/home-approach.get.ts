import { z } from 'zod'
import { readHomeSectionEditor } from '../../services/website/home-section-content'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo'])
  const page = z.coerce.number().int().min(1).max(100000).safeParse(getQuery(event).page ?? 1)
  if (!page.success) throw createError({ statusCode: 400, statusMessage: 'Invalid page' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readHomeSectionEditor(db, 'approach', page.data)
})
