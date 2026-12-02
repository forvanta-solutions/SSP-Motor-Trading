import { z } from 'zod'
import { commissionRecoverySchema } from '../../../../../../../shared/validation/commission-recovery'
import { authorizeCommissionRecovery } from '../../../../../../services/commissions/authorize-commission-recovery'
import { requireLocalRole } from '../../../../../../utils/local-role-guard'
import { readPrivatePdfWithDetails } from '../../../../../../utils/read-private-pdf-with-details'

interface PrivateBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const sale = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const payout = z.uuid().safeParse(getRouterParam(event, 'payoutId'))
  if (!sale.success || !payout.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale or payout ID' })
  const { details, evidence } = await readPrivatePdfWithDetails(event)
  const input = commissionRecoverySchema.safeParse(details)
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Enter a valid recovery amount, reason and PDF evidence' })
  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private recovery storage unavailable' })
  const fileId = crypto.randomUUID()
  const objectKey = `commission-recovery-evidence/${fileId}.pdf`
  const cleanup = async () => {
    await bucket.delete(objectKey).catch(() => console.warn('Commission recovery evidence cleanup failed', { fileId }))
  }
  try {
    await bucket.put(objectKey, evidence, { httpMetadata: { contentType: 'application/pdf' } })
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store recovery evidence' })
  }
  const recovery = await authorizeCommissionRecovery(db, session.id, sale.data, payout.data, input.data, objectKey).catch(() => {
    console.warn('Commission recovery authorization could not be confirmed', { fileId })
    throw createError({ statusCode: 503, statusMessage: 'Could not confirm recovery authorization' })
  })
  if (!recovery) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'Reload and check payout status or remaining recoverable amount' })
  }
  setResponseStatus(event, 201)
  return recovery
})
