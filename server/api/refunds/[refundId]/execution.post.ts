import { z } from 'zod'
import { recordRefundExecutionSchema } from '../../../../shared/validation/payment-refund'
import { recordRefundExecution } from '../../../services/payments/record-refund-execution'
import { readPrivatePdfWithDetails } from '../../../utils/read-private-pdf-with-details'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const refund = z.uuid().safeParse(getRouterParam(event, 'refundId'))
  if (!refund.success) throw createError({ statusCode: 400, statusMessage: 'Invalid refund ID' })
  const { details, evidence } = await readPrivatePdfWithDetails(event)
  const input = recordRefundExecutionSchema.safeParse(details)
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Check the refund method, execution date, and transaction reference' })

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private refund evidence storage unavailable' })
  const fileId = crypto.randomUUID()
  const objectKey = `refund-execution-evidence/${fileId}.pdf`
  const cleanup = async () => {
    await bucket.delete(objectKey).catch(() => console.warn('Refund evidence cleanup failed', { fileId }))
  }
  try {
    await bucket.put(objectKey, evidence, { httpMetadata: { contentType: 'application/pdf' } })
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store refund evidence' })
  }

  const execution = await recordRefundExecution(db, session.id, refund.data, input.data, objectKey).catch(() => {
    // Keep the evidence when the database commit outcome is unknown.
    console.warn('Refund execution recording could not be confirmed', { fileId })
    throw createError({ statusCode: 503, statusMessage: 'Could not confirm refund execution recording' })
  })
  if (!execution) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'Check the authorization, execution date, and existing refund record' })
  }
  setResponseStatus(event, 201)
  return execution
})
