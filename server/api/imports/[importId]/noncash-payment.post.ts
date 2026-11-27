import { z } from 'zod'
import { createNonCashImportPaymentSchema } from '../../../../shared/validation/import-advance-payment'
import { recordImportPayment } from '../../../services/imports/record-import-payment'
import { readPrivatePdfWithDetails } from '../../../utils/read-private-pdf-with-details'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const order = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!order.success) throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  const { details, evidence } = await readPrivatePdfWithDetails(event)
  const input = createNonCashImportPaymentSchema().safeParse(details)
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Check the import payment details' })

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private payment evidence storage unavailable' })
  const fileId = crypto.randomUUID()
  const objectKey = `import-payment-evidence/${fileId}.pdf`
  const cleanup = async () => {
    await bucket.delete(objectKey).catch(() => console.warn('Import payment evidence cleanup failed', { fileId }))
  }
  try {
    await bucket.put(objectKey, evidence, { httpMetadata: { contentType: 'application/pdf' } })
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store payment evidence' })
  }

  const payment = await recordImportPayment(db, session.id, order.data, input.data, objectKey).catch(() => {
    // Keep the evidence when the database commit outcome is unknown.
    console.warn('Import payment recording could not be confirmed', { fileId })
    throw createError({ statusCode: 503, statusMessage: 'Could not confirm payment recording' })
  })
  if (!payment) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'Check the import status, remaining stage amount, and existing submission' })
  }
  setResponseStatus(event, 201)
  return payment
})
