import { z } from 'zod'
import { recordPriceRevisionEvidence } from '../../../services/sales/record-price-revision-evidence'
import { readPrivatePdf } from '../../../utils/read-private-pdf'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const saleId = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const requestId = z.uuid().safeParse(getQuery(event).requestId)
  if (!saleId.success || !requestId.success) {
    throw createError({ statusCode: 400, statusMessage: 'Provide a valid sale ID and price revision request ID' })
  }

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private storage unavailable' })
  const bytes = await readPrivatePdf(event)
  const id = crypto.randomUUID()
  const objectKey = `sale-price-revision-evidence/${id}.pdf`
  const cleanup = async () => {
    await bucket.delete(objectKey).catch(() => console.warn('Price revision evidence cleanup failed', { id }))
  }

  try {
    await bucket.put(objectKey, bytes, { httpMetadata: { contentType: 'application/pdf' } })
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store the agreement evidence' })
  }

  const evidence = await recordPriceRevisionEvidence(db, session.id, {
    id, saleId: saleId.data, requestId: requestId.data, objectKey, sizeBytes: bytes.length,
  }).catch(() => {
    // Keep the file when the result of the D1 write is unknown.
    console.warn('Price revision evidence submission could not be confirmed', { id })
    throw createError({ statusCode: 503, statusMessage: 'Could not confirm evidence submission' })
  })
  if (!evidence) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'The price revision request is no longer eligible' })
  }
  setResponseStatus(event, 201)
  return evidence
})
