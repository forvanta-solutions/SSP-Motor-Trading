import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { commissionPayouts } from '../../../../../../../../database/schema/commission-payouts'
import { commissionRecoveries } from '../../../../../../../../database/schema/commission-recoveries'
import { requireLocalRole } from '../../../../../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const sale = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const payout = z.uuid().safeParse(getRouterParam(event, 'payoutId'))
  if (!sale.success || !payout.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale or payout ID' })
  const rows = await db.select({
    id: commissionRecoveries.id,
    amountMinor: commissionRecoveries.amountMinor,
    reason: commissionRecoveries.reason,
    authorizedAt: commissionRecoveries.authorizedAt,
  }).from(commissionRecoveries)
    .innerJoin(commissionPayouts, eq(commissionPayouts.id, commissionRecoveries.payoutId))
    .where(and(eq(commissionPayouts.id, payout.data), eq(commissionPayouts.saleId, sale.data)))
    .orderBy(desc(commissionRecoveries.authorizedAt), desc(commissionRecoveries.id))
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return { recoveries: rows }
})
