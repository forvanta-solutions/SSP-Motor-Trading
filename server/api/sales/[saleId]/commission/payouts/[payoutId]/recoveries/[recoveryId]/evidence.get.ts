import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { commissionPayouts } from '../../../../../../../../../database/schema/commission-payouts'
import { commissionRecoveries } from '../../../../../../../../../database/schema/commission-recoveries'
import { requireLocalRole } from '../../../../../../../../utils/local-role-guard'

interface PrivateBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const sale = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const payout = z.uuid().safeParse(getRouterParam(event, 'payoutId'))
  const recovery = z.uuid().safeParse(getRouterParam(event, 'recoveryId'))
  if (!sale.success || !payout.success || !recovery.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid recovery reference' })
  }
  const row = await db.select({ key: commissionRecoveries.evidenceObjectKey }).from(commissionRecoveries)
    .innerJoin(commissionPayouts, eq(commissionPayouts.id, commissionRecoveries.payoutId))
    .where(and(eq(commissionRecoveries.id, recovery.data), eq(commissionPayouts.id, payout.data),
      eq(commissionPayouts.saleId, sale.data))).get()
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Recovery evidence not found' })
  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private recovery storage unavailable' })
  const object = await bucket.get(row.key)
  if (!object) throw createError({ statusCode: 404, statusMessage: 'Recovery evidence not found' })
  setResponseHeader(event, 'Content-Type', 'application/pdf')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="commission-recovery-evidence.pdf"')
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, object.body)
})
