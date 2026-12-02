import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { customerImportAgreements } from '../../../../database/schema/customer-import-agreements'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  const page = z.coerce.number().int().min(1).max(100000).safeParse(getQuery(event).page ?? 1)
  if (!id.success || !page.success) throw createError({ statusCode: 400, statusMessage: 'Invalid import or page' })
  const rows = await db.select({
    version: customerImportAgreements.importVersion,
    sourceVersion: customerImportAgreements.importVersion,
    uploadedAt: customerImportAgreements.submittedAt,
  }).from(customerImportAgreements)
    .where(eq(customerImportAgreements.importId, id.data))
    .orderBy(desc(customerImportAgreements.importVersion)).limit(26).offset((page.data - 1) * 25)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return { versions: rows.slice(0, 25), hasNextPage: rows.length > 25 }
})
