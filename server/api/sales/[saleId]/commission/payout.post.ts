import { z } from 'zod'
import { recordCommissionPayoutSchema } from '../../../../../shared/validation/commission-payout'
import { recordCommissionPayout } from '../../../../services/commissions/record-commission-payout'
import { requireLocalRole } from '../../../../utils/local-role-guard'
import { readPrivatePdfWithDetails } from '../../../../utils/read-private-pdf-with-details'

interface PrivateBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const { details, evidence } = await readPrivatePdfWithDetails(event)
  const input = recordCommissionPayoutSchema.safeParse(details)
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Enter valid payout details and PDF evidence' })
  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private payout storage unavailable' })
  const fileId = crypto.randomUUID()
  const objectKey = `commission-payout-evidence/${fileId}.pdf`
  const cleanup = async () => {
    await bucket.delete(objectKey).catch(() => console.warn('Commission payout evidence cleanup failed', { fileId }))
  }
  try {
    await bucket.put(objectKey, evidence, { httpMetadata: { contentType: 'application/pdf' } })
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store payout evidence' })
  }
  const payout = await recordCommissionPayout(db, session.id, id.data, input.data, objectKey).catch(() => {
    console.warn('Commission payout recording could not be confirmed', { fileId })
    throw createError({ statusCode: 503, statusMessage: 'Could not confirm payout recording' })
  })
  if (!payout) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'Reload and check payout approval, eligibility, date and existing payout' })
  }
  setResponseStatus(event, 201)
  return payout
})
