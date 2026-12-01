import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { commissionPayouts } from '../../../../../../database/schema/commission-payouts'
import { sales } from '../../../../../../database/schema/sales'
import { requireLocalRole } from '../../../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'representative'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const page = z.coerce.number().int().min(1).max(100000).safeParse(getQuery(event).page ?? 1)
  if (!id.success || !page.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale or page' })
  const rows = await db.select({
    id: commissionPayouts.id,
    reference: commissionPayouts.reference,
    amountMinor: commissionPayouts.amountMinor,
    method: commissionPayouts.method,
    paidAt: commissionPayouts.paidAt,
    status: commissionPayouts.status,
    recordedBy: commissionPayouts.recordedBy,
  }).from(commissionPayouts)
    .innerJoin(sales, eq(sales.id, commissionPayouts.saleId))
    .where(and(eq(sales.id, id.data), session.role === 'representative'
      ? eq(sales.representativeId, session.userId) : undefined))
    .orderBy(desc(commissionPayouts.recordedAt), desc(commissionPayouts.id))
    .limit(26).offset((page.data - 1) * 25)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return {
    payouts: rows.slice(0, 25).map(row => ({
      id: row.id, reference: row.reference, amountMinor: row.amountMinor,
      method: row.method, paidAt: row.paidAt, status: row.status,
      canVerify: session.role === 'ceo' || (session.role === 'manager' && row.recordedBy !== session.userId),
    })),
    hasNextPage: rows.length > 25,
  }
})
