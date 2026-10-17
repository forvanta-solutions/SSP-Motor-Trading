import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { users } from '../../../../../database/schema/users'
import { vehiclePriceProposals } from '../../../../../database/schema/vehicle-price-proposals'
import { vehicles } from '../../../../../database/schema/vehicles'
import { requireLocalRole } from '../../../../utils/local-role-guard'

const pageSize = 25
const pageSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000))

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  const page = pageSchema.safeParse(getQuery(event).page ?? '1')
  if (!id.success || !page.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle ID or page number' })
  }

  const vehicle = await db.select({ id: vehicles.id }).from(vehicles)
    .where(eq(vehicles.id, id.data)).get()
  if (!vehicle) {
    throw createError({ statusCode: 404, statusMessage: 'Vehicle not found' })
  }

  const rows = await db.select({
    id: vehiclePriceProposals.id,
    vehicleVersion: vehiclePriceProposals.vehicleVersion,
    amountMinor: vehiclePriceProposals.amountMinor,
    proposerName: users.name,
    proposedAt: vehiclePriceProposals.proposedAt,
    reason: vehiclePriceProposals.reason,
    status: vehiclePriceProposals.status,
    decidedAt: vehiclePriceProposals.decidedAt,
    decisionReason: vehiclePriceProposals.decisionReason,
  }).from(vehiclePriceProposals)
    .innerJoin(users, eq(users.id, vehiclePriceProposals.proposedBy))
    .where(eq(vehiclePriceProposals.vehicleId, id.data))
    .orderBy(desc(vehiclePriceProposals.proposedAt), desc(vehiclePriceProposals.id))
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  return { proposals: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
