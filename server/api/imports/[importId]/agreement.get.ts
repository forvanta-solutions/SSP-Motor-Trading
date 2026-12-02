import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { customerImportAgreements } from '../../../../database/schema/customer-import-agreements'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo'])
  const importId = z.uuid().safeParse(getRouterParam(event, 'importId'))
  const version = z.string().regex(/^[1-9]\d*$/).transform(Number)
    .pipe(z.number().int().safe().positive()).optional().safeParse(getQuery(event).version)
  if (!importId.success || !version.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID or agreement version' })
  }

  const agreement = await db.select({ objectKey: customerImportAgreements.objectKey })
    .from(customerImportAgreements)
    .where(and(eq(customerImportAgreements.importId, importId.data),
      version.data === undefined ? undefined : eq(customerImportAgreements.importVersion, version.data)))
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
  setResponseHeader(event, 'Content-Disposition', `attachment; filename="signed-import-agreement-v${version.data ?? 'latest'}.pdf"`)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, object.body)
})
