import { recordPaymentDescriptionCorrectionSchema } from '../../../shared/validation/payment-correction'
import { recordPaymentDescriptionCorrection } from '../../services/payments/record-payment-description-correction'
import { readPrivatePdfWithDetails } from '../../utils/read-private-pdf-with-details'
import { requireLocalRole } from '../../utils/local-role-guard'

interface PrivateBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const { details, evidence } = await readPrivatePdfWithDetails(event)
  const input = recordPaymentDescriptionCorrectionSchema.safeParse(details)
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Provide a valid payment reference, corrected description, and reason' })

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private correction evidence storage unavailable' })
  const fileId = crypto.randomUUID()
  const objectKey = `payment-correction-evidence/${fileId}.pdf`
  const cleanup = async () => {
    await bucket.delete(objectKey).catch(() => console.warn('Payment correction evidence cleanup failed', { fileId }))
  }
  try {
    await bucket.put(objectKey, evidence, { httpMetadata: { contentType: 'application/pdf' } })
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store payment correction evidence' })
  }

  const result = await recordPaymentDescriptionCorrection(db, session.id, input.data, objectKey).catch(() => {
    // Keep the evidence when the database commit outcome is unknown.
    console.warn('Payment correction recording could not be confirmed', { fileId })
    throw createError({ statusCode: 503, statusMessage: 'Could not confirm payment correction recording' })
  })
  if (!result) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'Check the verified payment reference and existing correction' })
  }
  setResponseStatus(event, 201)
  return result
})
