import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { customers } from '../../../database/schema/customers'
import { reservations } from '../../../database/schema/reservations'
import { vehicles } from '../../../database/schema/vehicles'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25
const pageSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000))

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const page = pageSchema.safeParse(getQuery(event).page ?? '1')
  if (!page.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid page number' })
  }

  const rows = await db.select({
    id: reservations.id,
    reference: reservations.reference,
    customerName: customers.name,
    customerReference: customers.reference,
    vehicleId: vehicles.id,
    vehicleReference: vehicles.reference,
    status: reservations.status,
    expiresAt: reservations.expiresAt,
  }).from(reservations)
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .innerJoin(vehicles, eq(vehicles.id, reservations.vehicleId))
    .orderBy(desc(reservations.createdAt), desc(reservations.id))
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  return { reservations: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
