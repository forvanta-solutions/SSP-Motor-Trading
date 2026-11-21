import { z } from 'zod'
import { createNonCashSalePaymentSchema } from '../../../../shared/validation/sale-payment'
import { recordSalePayment } from '../../../services/sales/record-sale-payment'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

const maxEvidenceBytes = 5_000_000
const maxDetailsBytes = 4096

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const sale = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!sale.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  if (!getHeader(event, 'content-type')?.toLowerCase().startsWith('multipart/form-data;')) {
    throw createError({ statusCode: 415, statusMessage: 'Expected multipart payment details and evidence' })
  }
  const length = getHeader(event, 'content-length')
  if (length === undefined) throw createError({ statusCode: 411, statusMessage: 'Content-Length required' })
  if (!/^\d+$/.test(length) || Number(length) > maxEvidenceBytes + maxDetailsBytes + 8192) {
    throw createError({ statusCode: 413, statusMessage: 'Payment upload is too large' })
  }

  const parts = await readMultipartFormData(event)
  const details = parts?.find(part => part.name === 'details')
  const evidence = parts?.find(part => part.name === 'evidence')
  if (parts?.length !== 2 || !details || details.data.length > maxDetailsBytes || !evidence
    || evidence.type !== 'application/pdf' || evidence.data.length > maxEvidenceBytes
    || evidence.data.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw createError({ statusCode: 400, statusMessage: 'Provide payment details and PDF evidence up to 5 MB' })
  }
  let raw: unknown
  try {
    raw = JSON.parse(details.data.toString('utf8'))
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid payment details' })
  }
  const input = createNonCashSalePaymentSchema().safeParse(raw)
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Check the sale payment details' })

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private payment evidence storage unavailable' })
  const fileId = crypto.randomUUID()
  const objectKey = `sale-payment-evidence/${fileId}.pdf`
  const cleanup = async () => {
    await bucket.delete(objectKey).catch(() => console.warn('Sale payment evidence cleanup failed', { fileId }))
  }
  try {
    await bucket.put(objectKey, evidence.data, { httpMetadata: { contentType: 'application/pdf' } })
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
