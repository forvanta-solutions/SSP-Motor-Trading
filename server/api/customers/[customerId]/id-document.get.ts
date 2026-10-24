import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { customerIdDocuments } from '../../../../database/schema/customer-id-documents'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'customerId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid customer ID' })
  }

  const document = await db.select({ key: customerIdDocuments.objectKey }).from(customerIdDocuments)
    .where(eq(customerIdDocuments.customerId, id.data))
    .orderBy(desc(customerIdDocuments.version))
    .get()
  if (!document) {
    throw createError({ statusCode: 404, statusMessage: 'ID document not found' })
  }

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) {
    throw createError({ statusCode: 503, statusMessage: 'Private storage unavailable' })
  }
  const object = await bucket.get(document.key)
  if (!object) {
    throw createError({ statusCode: 404, statusMessage: 'ID document not found' })
  }

  setResponseHeader(event, 'Content-Type', 'application/pdf')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="customer-id.pdf"')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, object.body)
})
