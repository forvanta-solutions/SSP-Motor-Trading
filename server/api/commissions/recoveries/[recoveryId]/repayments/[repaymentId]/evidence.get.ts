import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { commissionRecoveryRepayments } from '../../../../../../../database/schema/commission-recovery-repayments'
import { requireLocalRole } from '../../../../../../utils/local-role-guard'

interface PrivateBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const recoveryId = z.uuid().safeParse(getRouterParam(event, 'recoveryId'))
  const repaymentId = z.uuid().safeParse(getRouterParam(event, 'repaymentId'))
  if (!recoveryId.success || !repaymentId.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid repayment reference' })
  }
  const row = await db.select({ key: commissionRecoveryRepayments.evidenceObjectKey })
    .from(commissionRecoveryRepayments)
    .where(and(eq(commissionRecoveryRepayments.recoveryId, recoveryId.data),
      eq(commissionRecoveryRepayments.id, repaymentId.data))).get()
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Repayment evidence not found' })
  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private repayment storage unavailable' })
  const object = await bucket.get(row.key)
  if (!object) throw createError({ statusCode: 404, statusMessage: 'Repayment evidence not found' })
  setResponseHeader(event, 'Content-Type', 'application/pdf')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="commission-repayment-evidence.pdf"')
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, object.body)
})
