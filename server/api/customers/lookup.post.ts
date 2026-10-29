import { and, asc, eq, isNull, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { customers } from '../../../database/schema/customers'
import { customerPhoneSchema } from '../../../shared/validation/customer-identity'
import { requireLocalRole } from '../../utils/local-role-guard'
import { readAuthJson } from '../../utils/read-auth-json'

const lookupSchema = z.strictObject({
  term: z.string().trim().min(2).max(150),
  page: z.number().int().min(1).max(100_000).default(1),
  activeOnly: z.boolean().default(false),
})
const pageSize = 25

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const input = lookupSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Enter a search term of 2 to 150 characters' })
  }

  const { term, page, activeOnly } = input.data
  const phone = customerPhoneSchema.safeParse(term)
  const rows = await db.select({
    id: customers.id,
    reference: customers.reference,
    name: customers.name,
    archived: sql<boolean>`${customers.archivedAt} IS NOT NULL`.mapWith(Boolean),
  }).from(customers)
    .where(and(
      activeOnly ? isNull(customers.archivedAt) : undefined,
      or(
        eq(customers.reference, term.toUpperCase()),
        sql`instr(lower(${customers.name}), ${term.toLowerCase()}) > 0`,
        phone.success ? eq(customers.phone, phone.data) : undefined,
      ),
    ))
    .orderBy(asc(customers.reference))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize)

  return { customers: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
