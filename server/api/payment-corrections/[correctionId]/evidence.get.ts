import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { paymentCorrections } from '../../../../database/schema/payment-corrections'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db } = await requireLocalRole(event, ['ceo'])
  const correction = z.uuid().safeParse(getRouterParam(event, 'correctionId'))
  if (!correction.success) throw createError({ statusCode: 400, statusMessage: 'Invalid correction ID' })
  const evidence = await db.select({ objectKey: paymentCorrections.evidenceObjectKey })
    .from(paymentCorrections).where(eq(paymentCorrections.id, correction.data)).get()
  if (!evidence) throw createError({ statusCode: 404, statusMessage: 'Correction evidence not found' })

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private correction evidence storage unavailable' })
  const object = await bucket.get(evidence.objectKey)
  if (!object) throw createError({ statusCode: 404, statusMessage: 'Correction evidence not found' })
  setResponseHeader(event, 'Content-Type', 'application/pdf')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="payment-correction-evidence.pdf"')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, object.body)
})
