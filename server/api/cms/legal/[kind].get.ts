import { z } from 'zod'
import { legalContentKindSchema } from '../../../../shared/validation/legal-content'
import { readLegalContentEditor } from '../../../services/website/legal-content'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo'])
  const kind = legalContentKindSchema.safeParse(getRouterParam(event, 'kind'))
  const page = z.coerce.number().int().min(1).max(100_000).safeParse(getQuery(event).page ?? 1)
  if (!kind.success || !page.success) throw createError({ statusCode: 400, statusMessage: 'Invalid content request' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readLegalContentEditor(db, kind.data, page.data)
})
