import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { saleInvoices, saleInvoiceVersions } from '../../../../database/schema/sale-invoices'
import { salePriceRevisionEvidence } from '../../../../database/schema/sale-price-revision-evidence'
import { salePriceRevisionRequests } from '../../../../database/schema/sale-price-revision-requests'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db } = await requireLocalRole(event, ['ceo'])
  const saleId = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const evidenceId = z.uuid().safeParse(getQuery(event).evidenceId)
  if (!saleId.success || !evidenceId.success) {
    throw createError({ statusCode: 400, statusMessage: 'Provide a valid sale and evidence ID' })
  }

  const evidence = await db.select({ objectKey: salePriceRevisionEvidence.objectKey })
    .from(salePriceRevisionEvidence)
    .innerJoin(salePriceRevisionRequests, eq(salePriceRevisionRequests.id, salePriceRevisionEvidence.requestId))
    .innerJoin(saleInvoiceVersions, eq(saleInvoiceVersions.id, salePriceRevisionRequests.baseInvoiceVersionId))
    .innerJoin(saleInvoices, eq(saleInvoices.id, saleInvoiceVersions.invoiceId))
    .where(and(eq(saleInvoices.saleId, saleId.data), eq(salePriceRevisionEvidence.id, evidenceId.data)))
    .get()
  if (!evidence) throw createError({ statusCode: 404, statusMessage: 'Agreement evidence not found' })

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private storage unavailable' })
  const object = await bucket.get(evidence.objectKey)
  if (!object) throw createError({ statusCode: 404, statusMessage: 'Agreement evidence not found' })

  setResponseHeader(event, 'Content-Type', 'application/pdf')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="price-revision-agreement.pdf"')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, object.body)
})
