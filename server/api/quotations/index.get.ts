import { and, desc, eq, sql } from 'drizzle-orm'
import { customers } from '../../../database/schema/customers'
import { quotationDecisions } from '../../../database/schema/quotation-decisions'
import { quotationRevisions } from '../../../database/schema/quotation-revisions'
import { quotations } from '../../../database/schema/quotations'
import { vehicles } from '../../../database/schema/vehicles'
import { quotationListSchema } from '../../../shared/validation/quotation'
import { quotationStatusAt } from '../../services/quotations/quotation-status'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const query = quotationListSchema.safeParse(getQuery(event))
  if (!query.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid quotation list parameters' })
  }
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const { page, search, type, status } = query.data
  const currentStatus = quotationStatusAt(Date.now())
  const rows = await db.select({
    id: quotations.id,
    reference: quotations.reference,
    customerReference: customers.reference,
    type: quotations.type,
    revision: quotationRevisions.revision,
    decision: quotationDecisions.decision,
    status: currentStatus,
    vehicleReference: vehicles.reference,
    vehicleRequirements: quotationRevisions.vehicleRequirements,
    expiresAt: quotationRevisions.expiresAt,
  }).from(quotations)
    .innerJoin(customers, eq(customers.id, quotations.customerId))
    .innerJoin(quotationRevisions, and(
      eq(quotationRevisions.quotationId, quotations.id),
      eq(quotationRevisions.revision, sql<number>`(
        SELECT MAX(revision) FROM ${quotationRevisions} AS revisions
        WHERE revisions.quotation_id = ${quotations.id}
      )`),
    ))
    .leftJoin(quotationDecisions, eq(quotationDecisions.revisionId, quotationRevisions.id))
    .leftJoin(vehicles, eq(vehicles.id, quotationRevisions.vehicleId))
    .where(and(
      type === 'all' ? undefined : eq(quotations.type, type),
      status === 'all' ? undefined : eq(currentStatus, status),
      search ? sql`(instr(${quotations.reference}, ${search}) > 0 OR instr(${customers.reference}, ${search}) > 0)` : undefined,
    ))
    .orderBy(desc(quotations.createdAt), desc(quotations.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize)

  return { quotations: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
