import { and, asc, eq, isNotNull, isNull, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { customers } from '../../../database/schema/customers'
import { customerPhoneSchema } from '../../../shared/validation/customer-identity'
import { requireLocalRole } from '../../utils/local-role-guard'

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  search: z.string().trim().max(150).default(''),
  status: z.enum(['active', 'archived', 'all']).default('active'),
})
const pageSize = 25

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const query = querySchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid customer list filters' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const { page, search, status } = query.data
  const phone = search ? customerPhoneSchema.safeParse(search) : null
  const rows = await db.select({
    id: customers.id,
    reference: customers.reference,
    name: customers.name,
    archived: sql<boolean>`${customers.archivedAt} IS NOT NULL`.mapWith(Boolean),
  }).from(customers)
    .where(and(
      status === 'active' ? isNull(customers.archivedAt) : status === 'archived' ? isNotNull(customers.archivedAt) : undefined,
      search ? or(
        eq(customers.reference, search.toUpperCase()),
        sql`instr(lower(${customers.name}), ${search.toLowerCase()}) > 0`,
        phone?.success ? eq(customers.phone, phone.data) : undefined,
      ) : undefined,
    ))
    .orderBy(asc(customers.reference))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize)

  return { customers: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
