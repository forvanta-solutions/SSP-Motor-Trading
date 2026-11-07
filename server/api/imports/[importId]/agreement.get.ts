import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { customerImportAgreements } from '../../../../database/schema/customer-import-agreements'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo'])
  const importId = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!importId.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  }

  const agreement = await db.select({ objectKey: customerImportAgreements.objectKey })
    .from(customerImportAgreements)
    .where(eq(customerImportAgreements.importId, importId.data))
    .orderBy(desc(customerImportAgreements.importVersion))
    .get()
  if (!agreement) {
    throw createError({ statusCode: 404, statusMessage: 'Signed agreement not found' })
  }

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) {
    throw createError({ statusCode: 503, statusMessage: 'Private storage unavailable' })
  }
  const object = await bucket.get(agreement.objectKey)
  if (!object) {
    throw createError({ statusCode: 404, statusMessage: 'Signed agreement not found' })
  }

  setResponseHeader(event, 'Content-Type', 'application/pdf')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="signed-import-agreement.pdf"')
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, object.body)
})
