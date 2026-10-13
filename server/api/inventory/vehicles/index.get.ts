import { asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { branches } from '../../../../database/schema/branches'
import { vehicles } from '../../../../database/schema/vehicles'
import { requireLocalRole } from '../../../utils/local-role-guard'

const pageSize = 25
const pageSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000))

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const page = pageSchema.safeParse(getQuery(event).page ?? '1')
  if (!page.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid page number' })
  }

  const rows = await db.select({
    id: vehicles.id,
    reference: vehicles.reference,
    make: vehicles.make,
    model: vehicles.model,
    grade: vehicles.grade,
    branch: branches.name,
  }).from(vehicles)
    .innerJoin(branches, eq(vehicles.branchId, branches.id))
    .orderBy(asc(vehicles.reference))
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  return { vehicles: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
