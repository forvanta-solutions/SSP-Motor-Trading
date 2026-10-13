import { and, asc, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { branches } from '../../../../database/schema/branches'
import { vehicles } from '../../../../database/schema/vehicles'
import { requireLocalRole } from '../../../utils/local-role-guard'

const pageSize = 25
const pageSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000))
const searchSchema = z.string().trim().max(100)
const branchSchema = z.uuid().optional()
const sortSchema = z.enum(['reference-asc', 'reference-desc', 'vehicle-asc'])
const sortOrders = {
  'reference-asc': [asc(vehicles.reference)],
  'reference-desc': [desc(vehicles.reference)],
  'vehicle-asc': [asc(sql`lower(${vehicles.make})`), asc(sql`lower(${vehicles.model})`), asc(vehicles.reference)],
}

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const query = getQuery(event)
  const page = pageSchema.safeParse(query.page ?? '1')
  const search = searchSchema.safeParse(query.search ?? '')
  const sort = sortSchema.safeParse(query.sort ?? 'reference-asc')
  const branch = branchSchema.safeParse(query.branchId)
  if (!page.success || !search.success || !sort.success || !branch.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid inventory list parameters' })
  }

  const term = search.data.toLowerCase()

  const rows = await db.select({
    id: vehicles.id,
    reference: vehicles.reference,
    make: vehicles.make,
    model: vehicles.model,
    grade: vehicles.grade,
    branch: branches.name,
  }).from(vehicles)
    .innerJoin(branches, eq(vehicles.branchId, branches.id))
    .where(and(branch.data ? eq(vehicles.branchId, branch.data) : undefined, term ? sql`
      instr(lower(${vehicles.reference}), ${term}) > 0
      OR instr(lower(${vehicles.make} || ' ' || ${vehicles.model}), ${term}) > 0
    ` : undefined))
    .orderBy(...sortOrders[sort.data])
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  return { vehicles: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
