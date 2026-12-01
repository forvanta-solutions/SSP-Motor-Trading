import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { commissionPayouts } from '../../../../../../../database/schema/commission-payouts'
import { requireLocalRole } from '../../../../../../utils/local-role-guard'

interface PrivateBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const sale = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const payout = z.uuid().safeParse(getRouterParam(event, 'payoutId'))
  if (!sale.success || !payout.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale or payout ID' })
  const row = await db.select({ key: commissionPayouts.evidenceObjectKey }).from(commissionPayouts)
    .where(and(eq(commissionPayouts.saleId, sale.data), eq(commissionPayouts.id, payout.data))).get()
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Payout evidence not found' })
  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private payout storage unavailable' })
  const object = await bucket.get(row.key)
  if (!object) throw createError({ statusCode: 404, statusMessage: 'Payout evidence not found' })
  setResponseHeader(event, 'Content-Type', 'application/pdf')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="commission-payout-evidence.pdf"')
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, object.body)
})
