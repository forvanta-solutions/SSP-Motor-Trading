import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { customers } from '../../../database/schema/customers'
import { saleCancellationAuthorizations } from '../../../database/schema/sale-cancellation-authorizations'
import { saleConfirmations } from '../../../database/schema/sale-confirmations'
import { saleHandovers } from '../../../database/schema/sale-handovers'
import { sales } from '../../../database/schema/sales'
import { vehicleAllocations } from '../../../database/schema/vehicle-allocations'
import { vehicles } from '../../../database/schema/vehicles'
import { requireLocalRole } from '../../utils/local-role-guard'

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  search: z.string().trim().max(80).default(''),
})
const pageSize = 25

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const query = querySchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid handover list filters' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { page, search } = query.data
  const rows = await db.select({
    saleId: sales.id,
    saleReference: sales.reference,
    customerName: customers.name,
    vehicleReference: vehicles.reference,
    vehicleMake: vehicles.make,
    vehicleModel: vehicles.model,
    handoverVersion: saleHandovers.version,
    completed: sql<boolean>`EXISTS (
      SELECT 1 FROM sale_handover_completions AS completion
      WHERE completion.handover_id = ${saleHandovers.id}
    )`.mapWith(Boolean),
  }).from(sales)
    .innerJoin(saleConfirmations, eq(saleConfirmations.saleId, sales.id))
    .innerJoin(vehicles, eq(vehicles.id, sales.vehicleId))
    .innerJoin(customers, eq(customers.id, sales.customerId))
    .innerJoin(vehicleAllocations, and(eq(vehicleAllocations.vehicleId, vehicles.id),
      eq(vehicleAllocations.ownerType, 'sale'), eq(vehicleAllocations.ownerId, sales.id)))
    .leftJoin(saleHandovers, eq(saleHandovers.saleId, sales.id))
    .leftJoin(saleCancellationAuthorizations, eq(saleCancellationAuthorizations.saleId, sales.id))
    .where(and(eq(sales.status, 'draft'), isNull(saleCancellationAuthorizations.saleId),
      search ? sql`(instr(${sales.reference}, ${search}) > 0 OR instr(${vehicles.reference}, ${search}) > 0
        OR instr(${customers.name}, ${search}) > 0)` : undefined))
    .orderBy(desc(sales.createdAt), desc(sales.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize)
  return { handovers: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
