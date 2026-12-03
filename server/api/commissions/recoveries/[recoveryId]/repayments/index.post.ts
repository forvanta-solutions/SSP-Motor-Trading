import { z } from 'zod'
import { recordCommissionRecoveryRepayment } from '../../../../../services/commissions/record-commission-recovery-repayment'
import { requireLocalRole } from '../../../../../utils/local-role-guard'
import { readPrivatePdfWithDetails } from '../../../../../utils/read-private-pdf-with-details'
import { recordCommissionRecoveryRepaymentSchema } from '../../../../../../shared/validation/commission-recovery-repayment'

interface PrivateBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const recoveryId = z.uuid().safeParse(getRouterParam(event, 'recoveryId'))
  if (!recoveryId.success) throw createError({ statusCode: 400, statusMessage: 'Invalid recovery ID' })
  const { details, evidence } = await readPrivatePdfWithDetails(event)
  const input = recordCommissionRecoveryRepaymentSchema.safeParse(details)
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Enter valid repayment details and PDF evidence' })
  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private repayment storage unavailable' })
  const fileId = crypto.randomUUID()
  const objectKey = `commission-repayment-evidence/${fileId}.pdf`
  const cleanup = async () => {
    await bucket.delete(objectKey).catch(() => console.warn('Commission repayment evidence cleanup failed', { fileId }))
  }
  try {
    await bucket.put(objectKey, evidence, { httpMetadata: { contentType: 'application/pdf' } })
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store repayment evidence' })
  }
  const repayment = await recordCommissionRecoveryRepayment(
    db, session.id, recoveryId.data, input.data, objectKey,
  ).catch(() => {
    console.warn('Commission repayment recording could not be confirmed', { fileId })
    throw createError({ statusCode: 503, statusMessage: 'Could not confirm repayment recording' })
  })
  if (!repayment) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'Reload and check authorized recovery, date and remaining amount' })
  }
  setResponseStatus(event, 201)
  return repayment
})
