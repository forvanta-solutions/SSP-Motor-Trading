import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { importPayments } from '../../../../../../database/schema/import-payments'
import { requireLocalRole } from '../../../../../utils/local-role-guard'

interface PrivateBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const order = z.uuid().safeParse(getRouterParam(event, 'importId'))
  const payment = z.uuid().safeParse(getRouterParam(event, 'paymentId'))
  if (!order.success || !payment.success) throw createError({ statusCode: 400, statusMessage: 'Invalid import or payment ID' })

  const evidence = await db.select({ key: importPayments.evidenceObjectKey }).from(importPayments)
    .where(and(eq(importPayments.importId, order.data), eq(importPayments.id, payment.data))).get()
  if (!evidence?.key) throw createError({ statusCode: 404, statusMessage: 'Payment evidence not found' })

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private payment evidence storage unavailable' })
  const object = await bucket.get(evidence.key)
  if (!object) throw createError({ statusCode: 404, statusMessage: 'Payment evidence not found' })

  setResponseHeader(event, 'Content-Type', 'application/pdf')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="import-payment-evidence.pdf"')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, object.body)
})
