import { and, desc, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import { vehicleImports } from '../../../database/schema/vehicle-imports'
import { requireLocalRole } from '../../utils/local-role-guard'

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  search: z.string().trim().max(32).default(''),
})
const pageSize = 25

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const query = querySchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid payment import search' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const term = query.data.search.toLowerCase()
  const rows = await db.select({
    id: vehicleImports.id,
    reference: vehicleImports.reference,
    status: vehicleImports.status,
    cancelledAt: vehicleImports.cancelledAt,
  }).from(vehicleImports)
    .where(and(
      inArray(vehicleImports.status, ['confirmed', 'purchased']),
      sql`${vehicleImports.type} = 'customer_specific'`,
      term ? sql`instr(lower(${vehicleImports.reference}), ${term}) > 0` : undefined,
    ))
    .orderBy(desc(vehicleImports.createdAt), desc(vehicleImports.id))
    .limit(pageSize + 1)
    .offset((query.data.page - 1) * pageSize)

  return { imports: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
