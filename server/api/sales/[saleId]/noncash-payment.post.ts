import { z } from 'zod'
import { createNonCashSalePaymentSchema } from '../../../../shared/validation/sale-payment'
import { recordSalePayment } from '../../../services/sales/record-sale-payment'
import { readPrivatePdfWithDetails } from '../../../utils/read-private-pdf-with-details'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const sale = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!sale.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const { details, evidence } = await readPrivatePdfWithDetails(event)
  const input = createNonCashSalePaymentSchema().safeParse(details)
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Check the sale payment details' })

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private payment evidence storage unavailable' })
  const fileId = crypto.randomUUID()
  const objectKey = `sale-payment-evidence/${fileId}.pdf`
  const cleanup = async () => {
    await bucket.delete(objectKey).catch(() => console.warn('Sale payment evidence cleanup failed', { fileId }))
  }
  try {
    await bucket.put(objectKey, evidence, { httpMetadata: { contentType: 'application/pdf' } })
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store payment evidence' })
  }

  const payment = await recordSalePayment(db, session.id, sale.data, input.data, objectKey).catch(() => {
    // Keep the evidence when the database commit outcome is unknown.
    console.warn('Sale payment recording could not be confirmed', { fileId })
    throw createError({ statusCode: 503, statusMessage: 'Could not confirm payment recording' })
  })
  if (!payment) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'Check the sale status, approved payer, remaining stage amount, and existing submission' })
  }
  setResponseStatus(event, 201)
  return payment
})
