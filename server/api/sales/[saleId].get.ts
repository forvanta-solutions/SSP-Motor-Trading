import { and, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { businessAuditEvents } from '../../../database/schema/business-audit-events'
import { customers } from '../../../database/schema/customers'
import { customerImportFinalPrices } from '../../../database/schema/customer-import-final-prices'
import { saleDraftDecisions } from '../../../database/schema/sale-draft-decisions'
import { saleAgreements } from '../../../database/schema/sale-agreements'
import { sales } from '../../../database/schema/sales'
import { users } from '../../../database/schema/users'
import { vehicleApprovedPrices } from '../../../database/schema/vehicle-approved-prices'
import { vehicleAllocations } from '../../../database/schema/vehicle-allocations'
import { vehicleImports } from '../../../database/schema/vehicle-imports'
import { vehicles } from '../../../database/schema/vehicles'
import { saleDraftStatusAt } from '../../services/sales/sale-draft-status'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const sale = await db.select({
    id: sales.id,
    reference: sales.reference,
    version: sales.version,
    status: saleDraftStatusAt(Date.now()),
    expiresAt: sales.expiresAt,
    createdByRole: sales.createdByRole,
    customerName: customers.name,
    customerReference: customers.reference,
    vehicleReference: vehicles.reference,
    vehicleMake: vehicles.make,
    vehicleModel: vehicles.model,
    representativeName: users.name,
    approvedPriceBasisMinor: sql<number>`COALESCE(${vehicleApprovedPrices.amountMinor}, ${customerImportFinalPrices.amountMinor})`.mapWith(Number),
    importReference: vehicleImports.reference,
    canReviewDraft: sql<boolean>`
      EXISTS (
        SELECT 1 FROM ${vehicleAllocations}
        WHERE ${vehicleAllocations.vehicleId} = ${sales.vehicleId}
          AND ${vehicleAllocations.ownerType} = 'sale' AND ${vehicleAllocations.ownerId} = ${sales.id}
      ) AND (${sales.importId} IS NULL OR (
        ${vehicleImports.status} = 'purchased' AND ${vehicleImports.heldAt} IS NULL AND ${vehicleImports.cancelledAt} IS NULL
      ))
    `.mapWith(Boolean),
    sellingPriceMinor: sales.sellingPriceMinor,
    downPaymentMinor: sales.downPaymentMinor,
    advanceMinor: sql<number>`COALESCE(${sales.advanceMinor}, 0)`.mapWith(Number),
    finalSettlementSource: sales.finalSettlementSource,
    cancellationReason: sql<string | null>`(
      SELECT reason FROM ${businessAuditEvents} AS cancellation
      WHERE cancellation.entity_type = 'sale' AND cancellation.entity_id = ${sales.id}
        AND cancellation.action = 'cancel_draft'
      ORDER BY cancellation.occurred_at DESC LIMIT 1
    )`,
  }).from(sales)
    .innerJoin(customers, eq(customers.id, sales.customerId))
    .innerJoin(vehicles, eq(vehicles.id, sales.vehicleId))
    .leftJoin(vehicleApprovedPrices, eq(vehicleApprovedPrices.id, sales.approvedVehiclePriceId))
    .leftJoin(customerImportFinalPrices, eq(customerImportFinalPrices.id, sales.approvedImportPriceId))
    .leftJoin(vehicleImports, eq(vehicleImports.id, sales.importId))
    .leftJoin(users, eq(users.id, sales.representativeId))
    .where(eq(sales.id, id.data))
    .get()
  if (!sale) throw createError({ statusCode: 404, statusMessage: 'Sale not found' })

  const decisions = await db.select({
    kind: saleDraftDecisions.kind,
    decision: saleDraftDecisions.decision,
    reason: saleDraftDecisions.reason,
    decidedAt: saleDraftDecisions.decidedAt,
  }).from(saleDraftDecisions)
    .where(and(eq(saleDraftDecisions.saleId, sale.id), eq(saleDraftDecisions.saleVersion, sale.version)))
  const agreement = await db.select({
    saleVersion: saleAgreements.saleVersion,
    uploadVersion: saleAgreements.uploadVersion,
    signedAt: saleAgreements.signedAt,
  }).from(saleAgreements)
    .where(eq(saleAgreements.saleId, sale.id))
    .orderBy(desc(saleAgreements.uploadVersion))
    .get()

  return {
    ...sale,
    canReviewDraft: session.role === 'ceo' && sale.status === 'draft' && sale.canReviewDraft,
    decisions,
    agreement: agreement ?? null,
    finalBalanceMinor: sale.sellingPriceMinor - sale.advanceMinor - sale.downPaymentMinor,
    requiresNegotiatedPriceApproval: sale.sellingPriceMinor !== sale.approvedPriceBasisMinor,
  }
})
