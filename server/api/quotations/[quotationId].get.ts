import { and, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { businessAuditEvents } from '../../../database/schema/business-audit-events'
import { customers } from '../../../database/schema/customers'
import { quotationDecisions } from '../../../database/schema/quotation-decisions'
import { quotationDocumentSnapshots } from '../../../database/schema/quotation-document-snapshots'
import { quotationRevisions } from '../../../database/schema/quotation-revisions'
import { quotations } from '../../../database/schema/quotations'
import { vehicleApprovedPrices } from '../../../database/schema/vehicle-approved-prices'
import { vehicles } from '../../../database/schema/vehicles'
import { quotationHistoryQuerySchema } from '../../../shared/validation/quotation'
import { quotationStatusAt } from '../../services/quotations/quotation-status'
import { requireLocalRole } from '../../utils/local-role-guard'

const historyPageSize = 10

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'quotationId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid quotation ID' })
  }
  const query = quotationHistoryQuerySchema.safeParse(getQuery(event))
  if (!query.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid quotation history parameters' })
  }
  const { revision, historyPage } = query.data
  const now = Date.now()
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
    isCurrentRevision: sql<boolean>`NOT EXISTS (
      SELECT 1 FROM ${quotationRevisions} AS newer
      WHERE newer.quotation_id = ${quotations.id} AND newer.revision > ${quotationRevisions.revision}
    )`.mapWith(Boolean),
    priceBasis: quotationRevisions.priceBasis,
    quotedPriceMinor: quotationRevisions.quotedPriceMinor,
    advanceMinor: quotationRevisions.advanceMinor,
    downPaymentMinor: quotationRevisions.downPaymentMinor,
    downPaymentTiming: quotationRevisions.downPaymentTiming,
    finalSettlementSource: quotationRevisions.finalSettlementSource,
    expiresAt: quotationRevisions.expiresAt,
    cancelledAt: quotationRevisions.cancelledAt,
    cancellationReason: sql<string | null>`(
      SELECT reason FROM ${businessAuditEvents} AS cancellation
      WHERE cancellation.entity_type = 'quotation' AND cancellation.entity_id = ${quotations.id}
        AND cancellation.action = 'cancel_revision' AND cancellation.resulting_version = ${quotationRevisions.revision}
      ORDER BY cancellation.occurred_at DESC LIMIT 1
    )`,
    warranty: quotationRevisions.warranty,
    deliveryEstimate: quotationRevisions.deliveryEstimate,
    terms: quotationRevisions.terms,
    decision: quotationDecisions.decision,
    status: quotationStatusAt(now),
    decisionReason: quotationDecisions.reason,
    decidedAt: quotationDecisions.decidedAt,
    snapshotCapturedAt: quotationDocumentSnapshots.capturedAt,
    customerArchivedAt: customers.archivedAt,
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
    .leftJoin(quotationDocumentSnapshots, eq(quotationDocumentSnapshots.revisionId, quotationRevisions.id))
    .leftJoin(vehicles, eq(vehicles.id, quotationRevisions.vehicleId))
    .where(and(
      eq(quotations.id, id.data),
      revision === undefined ? undefined : eq(quotationRevisions.revision, revision),
    ))
    .orderBy(desc(quotationRevisions.revision))
    .limit(1)
    .get()
  if (!quote) {
    throw createError({ statusCode: 404, statusMessage: 'Quotation not found' })
  }
  const history = await db.select({
    revision: quotationRevisions.revision,
    createdAt: quotationRevisions.createdAt,
    decision: quotationDecisions.decision,
    cancelledAt: quotationRevisions.cancelledAt,
  }).from(quotationRevisions)
    .leftJoin(quotationDecisions, eq(quotationDecisions.revisionId, quotationRevisions.id))
    .where(eq(quotationRevisions.quotationId, quote.id))
    .orderBy(desc(quotationRevisions.revision))
    .limit(historyPageSize + 1)
    .offset((historyPage - 1) * historyPageSize)

  const { customerArchivedAt, ...details } = quote
  const canDecide = quote.isCurrentRevision && ['ceo', 'manager'].includes(session.role)
  return {
    ...details,
    finalBalanceMinor: quote.quotedPriceMinor - quote.advanceMinor - quote.downPaymentMinor,
    canReview: canDecide && quote.status === 'draft',
    canCancel: canDecide && (quote.status === 'draft' || quote.status === 'approved'),
    canPrepareDocument: canDecide
      && quote.status === 'approved'
      && quote.snapshotCapturedAt === null && customerArchivedAt === null,
    canDownloadPreview: quote.snapshotCapturedAt !== null && ['ceo', 'manager'].includes(session.role),
    history: history.slice(0, historyPageSize),
    hasMoreHistory: history.length > historyPageSize,
  }
})
