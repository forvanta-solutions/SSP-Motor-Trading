import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { paymentRefundExecutions } from '../../../../database/schema/payment-refunds'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db } = await requireLocalRole(event, ['ceo'])
  const refund = z.uuid().safeParse(getRouterParam(event, 'refundId'))
  if (!refund.success) throw createError({ statusCode: 400, statusMessage: 'Invalid refund ID' })

  const evidence = await db.select({ objectKey: paymentRefundExecutions.evidenceObjectKey })
    .from(paymentRefundExecutions).where(eq(paymentRefundExecutions.refundId, refund.data)).get()
  if (!evidence) throw createError({ statusCode: 404, statusMessage: 'Refund evidence not found' })
  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private refund evidence storage unavailable' })
  const object = await bucket.get(evidence.objectKey)
  if (!object) throw createError({ statusCode: 404, statusMessage: 'Refund evidence not found' })

  setResponseHeader(event, 'Content-Type', 'application/pdf')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="refund-execution-evidence.pdf"')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, object.body)
})
