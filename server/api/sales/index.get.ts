import { and, desc, eq, sql } from 'drizzle-orm'
import { customers } from '../../../database/schema/customers'
import { sales } from '../../../database/schema/sales'
import { vehicles } from '../../../database/schema/vehicles'
import { saleDraftListSchema } from '../../../shared/validation/sale'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const query = saleDraftListSchema.safeParse(getQuery(event))
  if (!query.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid sale list parameters' })
  }
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const { page, search, status } = query.data
  const currentStatus = sql<typeof sales.$inferSelect.status>`CASE
    WHEN ${sales.status} = 'draft' AND ${sales.expiresAt} <= ${Date.now()} THEN 'expired'
    ELSE ${sales.status}
  END`
  const rows = await db.select({
    id: sales.id,
    reference: sales.reference,
    status: currentStatus,
    customerReference: customers.reference,
    vehicleReference: vehicles.reference,
    vehicleMake: vehicles.make,
    vehicleModel: vehicles.model,
    expiresAt: sales.expiresAt,
  }).from(sales)
    .innerJoin(customers, eq(customers.id, sales.customerId))
    .innerJoin(vehicles, eq(vehicles.id, sales.vehicleId))
    .where(and(
      status === 'all' ? undefined : eq(currentStatus, status),
      search ? sql`(
        instr(${sales.reference}, ${search}) > 0 OR instr(${customers.reference}, ${search}) > 0
        OR instr(${vehicles.reference}, ${search}) > 0
      )` : undefined,
    ))
    .orderBy(desc(sales.createdAt), desc(sales.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize)

  return { sales: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
