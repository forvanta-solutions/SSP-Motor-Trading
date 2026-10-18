import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { users } from '../../../../../database/schema/users'
import { vehicleApprovedPrices as prices } from '../../../../../database/schema/vehicle-approved-prices'
import { requireLocalRole } from '../../../../utils/local-role-guard'

const pageSize = 25
const pageSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000))

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  const page = pageSchema.safeParse(getQuery(event).page ?? '1')
  if (!id.success || !page.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle ID or page number' })
  }

  const rows = await db.select({
    id: prices.id,
    amountMinor: prices.amountMinor,
    approvedAt: prices.approvedAt,
    approverName: users.name,
    reason: prices.reason,
  }).from(prices)
    .innerJoin(users, eq(users.id, prices.approvedBy))
    .where(eq(prices.vehicleId, id.data))
    .orderBy(desc(prices.vehicleVersion))
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  return { prices: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
