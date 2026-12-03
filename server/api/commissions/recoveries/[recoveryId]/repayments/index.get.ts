import { desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { commissionRecoveryRepayments } from '../../../../../../database/schema/commission-recovery-repayments'
import { requireLocalRole } from '../../../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const recoveryId = z.uuid().safeParse(getRouterParam(event, 'recoveryId'))
  const page = z.coerce.number().int().min(1).max(100000).safeParse(getQuery(event).page ?? 1)
  if (!recoveryId.success || !page.success) throw createError({ statusCode: 400, statusMessage: 'Invalid recovery or page' })
  const rows = await db.select({
    id: commissionRecoveryRepayments.id,
    amountMinor: commissionRecoveryRepayments.amountMinor,
    method: commissionRecoveryRepayments.method,
    receivedAt: commissionRecoveryRepayments.receivedAt,
    status: commissionRecoveryRepayments.status,
  }).from(commissionRecoveryRepayments)
    .where(eq(commissionRecoveryRepayments.recoveryId, recoveryId.data))
    .orderBy(desc(commissionRecoveryRepayments.recordedAt), desc(commissionRecoveryRepayments.id))
    .limit(26).offset((page.data - 1) * 25)
  const totals = await db.select({
    allocatedMinor: sql<number>`COALESCE(SUM(CASE WHEN ${commissionRecoveryRepayments.status} IN ('pending', 'verified')
      THEN ${commissionRecoveryRepayments.amountMinor} ELSE 0 END), 0)`,
    verifiedMinor: sql<number>`COALESCE(SUM(CASE WHEN ${commissionRecoveryRepayments.status} = 'verified'
      THEN ${commissionRecoveryRepayments.amountMinor} ELSE 0 END), 0)`,
  }).from(commissionRecoveryRepayments)
    .where(eq(commissionRecoveryRepayments.recoveryId, recoveryId.data)).get()
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return { repayments: rows.slice(0, 25), hasNextPage: rows.length > 25,
    allocatedMinor: totals?.allocatedMinor ?? 0, verifiedMinor: totals?.verifiedMinor ?? 0 }
})
