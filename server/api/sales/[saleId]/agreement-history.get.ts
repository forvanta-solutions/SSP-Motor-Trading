import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { saleAgreements } from '../../../../database/schema/sale-agreements'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const page = z.coerce.number().int().min(1).max(100000).safeParse(getQuery(event).page ?? 1)
  if (!id.success || !page.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale or page' })
  const rows = await db.select({
    version: saleAgreements.uploadVersion,
    sourceVersion: saleAgreements.saleVersion,
    signedAt: saleAgreements.signedAt,
    finalBalanceDueDate: saleAgreements.finalBalanceDueDate,
    uploadedAt: saleAgreements.submittedAt,
  }).from(saleAgreements)
    .where(eq(saleAgreements.saleId, id.data))
    .orderBy(desc(saleAgreements.uploadVersion)).limit(26).offset((page.data - 1) * 25)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return { versions: rows.slice(0, 25), hasNextPage: rows.length > 25 }
})
