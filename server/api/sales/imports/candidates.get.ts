import { and, desc, eq, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { customerImportFinalPrices } from '../../../../database/schema/customer-import-final-prices'
import { customerImportTerms } from '../../../../database/schema/customer-import-terms'
import { customers } from '../../../../database/schema/customers'
import { vehicleImports } from '../../../../database/schema/vehicle-imports'
import { requireLocalRole } from '../../../utils/local-role-guard'

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  search: z.string().trim().max(150).default(''),
})
const pageSize = 25

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const query = querySchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid customer import search' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const term = query.data.search.toLowerCase()
  const rows = await db.select({
    reference: vehicleImports.reference,
    status: vehicleImports.status,
    cancelled: sql<boolean>`${vehicleImports.cancelledAt} IS NOT NULL`.mapWith(Boolean),
    customerName: customers.name,
    customerReference: customers.reference,
    canSelect: sql<boolean>`
      ${vehicleImports.status} = 'purchased'
      AND ${vehicleImports.cancelledAt} IS NULL
      AND ${vehicleImports.releasedAt} IS NULL
      AND ${customerImportFinalPrices.id} IS NOT NULL
    `.mapWith(Boolean),
  }).from(vehicleImports)
    .innerJoin(customerImportTerms, eq(customerImportTerms.importId, vehicleImports.id))
    .innerJoin(customers, eq(customers.id, customerImportTerms.customerId))
    .leftJoin(customerImportFinalPrices, eq(customerImportFinalPrices.importId, vehicleImports.id))
    .where(and(
      eq(vehicleImports.type, 'customer_specific'),
      term ? or(
        sql`instr(lower(${vehicleImports.reference}), ${term}) > 0`,
        sql`instr(lower(${customers.reference}), ${term}) > 0`,
        sql`instr(lower(${customers.name}), ${term}) > 0`,
      ) : undefined,
    ))
    .orderBy(desc(vehicleImports.reference))
    .limit(pageSize + 1)
    .offset((query.data.page - 1) * pageSize)

  return { imports: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
