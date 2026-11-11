import { desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { customers } from '../../../database/schema/customers'
import { quotationDecisions } from '../../../database/schema/quotation-decisions'
import { quotationRevisions } from '../../../database/schema/quotation-revisions'
import { quotations } from '../../../database/schema/quotations'
import { vehicleApprovedPrices } from '../../../database/schema/vehicle-approved-prices'
import { vehicles } from '../../../database/schema/vehicles'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'quotationId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid quotation ID' })
  }
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const quote = await db.select({
    id: quotations.id,
    reference: quotations.reference,
    type: quotations.type,
    customerId: quotations.customerId,
    customerReference: customers.reference,
    customerName: customers.name,
    vehicleReference: vehicles.reference,
    vehicleId: quotationRevisions.vehicleId,
    vehicleRequirements: quotationRevisions.vehicleRequirements,
    revision: quotationRevisions.revision,
    priceBasis: quotationRevisions.priceBasis,
    quotedPriceMinor: quotationRevisions.quotedPriceMinor,
    advanceMinor: quotationRevisions.advanceMinor,
    downPaymentMinor: quotationRevisions.downPaymentMinor,
    downPaymentTiming: quotationRevisions.downPaymentTiming,
    finalSettlementSource: quotationRevisions.finalSettlementSource,
    expiresAt: quotationRevisions.expiresAt,
    warranty: quotationRevisions.warranty,
    deliveryEstimate: quotationRevisions.deliveryEstimate,
    terms: quotationRevisions.terms,
    decision: quotationDecisions.decision,
    decisionReason: quotationDecisions.reason,
    decidedAt: quotationDecisions.decidedAt,
    requiresCeoPriceApproval: session.role === 'manager' ? sql<boolean>`
      ${quotations.type} = 'local' AND ${quotationRevisions.quotedPriceMinor} IS NOT (
        SELECT amount_minor FROM ${vehicleApprovedPrices}
        WHERE vehicle_id = ${quotationRevisions.vehicleId}
        ORDER BY vehicle_version DESC LIMIT 1
      )
    `.mapWith(Boolean) : sql<boolean>`0`.mapWith(Boolean),
  }).from(quotations)
    .innerJoin(customers, eq(customers.id, quotations.customerId))
    .innerJoin(quotationRevisions, eq(quotationRevisions.quotationId, quotations.id))
    .leftJoin(quotationDecisions, eq(quotationDecisions.revisionId, quotationRevisions.id))
    .leftJoin(vehicles, eq(vehicles.id, quotationRevisions.vehicleId))
    .where(eq(quotations.id, id.data))
    .orderBy(desc(quotationRevisions.revision))
    .limit(1)
    .get()
  if (!quote) {
    throw createError({ statusCode: 404, statusMessage: 'Quotation not found' })
  }

  return {
    ...quote,
    finalBalanceMinor: quote.quotedPriceMinor - quote.advanceMinor - quote.downPaymentMinor,
    canReview: ['ceo', 'manager'].includes(session.role) && quote.decision === null && quote.expiresAt > Date.now(),
  }
})
