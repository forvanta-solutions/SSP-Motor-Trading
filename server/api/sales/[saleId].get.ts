import { and, desc, eq, lte, sql } from 'drizzle-orm'
import { z } from 'zod'
import { businessAuditEvents } from '../../../database/schema/business-audit-events'
import { customers } from '../../../database/schema/customers'
import { customerIdDocuments } from '../../../database/schema/customer-id-documents'
import { customerImportFinalPrices } from '../../../database/schema/customer-import-final-prices'
import { commissionPolicies } from '../../../database/schema/commission-policies'
import { importPayments } from '../../../database/schema/import-payments'
import { saleDraftDecisions } from '../../../database/schema/sale-draft-decisions'
import { saleAgreements } from '../../../database/schema/sale-agreements'
import { saleImportPaymentTransfers } from '../../../database/schema/sale-import-payment-transfers'
import { saleInvoices, saleInvoiceVersions } from '../../../database/schema/sale-invoices'
import { salePriceRevisionRequests } from '../../../database/schema/sale-price-revision-requests'
import { salePriceRevisionEvidence } from '../../../database/schema/sale-price-revision-evidence'
import { salePriceRevisionDecisions } from '../../../database/schema/sale-price-revision-decisions'
import { sales } from '../../../database/schema/sales'
import { users } from '../../../database/schema/users'
import { vehicleApprovedPrices } from '../../../database/schema/vehicle-approved-prices'
import { vehicleAllocations } from '../../../database/schema/vehicle-allocations'
import { vehicleImports } from '../../../database/schema/vehicle-imports'
import { vehicles } from '../../../database/schema/vehicles'
import { saleDraftStatusAt } from '../../services/sales/sale-draft-status'
import { formatColomboDateInput } from '../../../shared/time/colombo'
import { importPaymentNetAmountSql } from '../../services/imports/import-payment-net-amount-sql'
import { salePaymentTargets } from '../../services/sales/sale-payment-targets'
import { saleVerifiedPaymentTotals } from '../../services/sales/sale-verified-payment-totals'
import { vehicleSaleFinancialStatus } from '../../services/sales/sale-financial-status'
import { readSaleCancellationSettlement } from '../../services/sales/finalize-sale-cancellation'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const sale = await db.select({
    id: sales.id,
    saleFinancialStatus: sql<'sale_in_progress' | 'sold' | 'handed_over' | null>`CASE WHEN EXISTS (
      SELECT 1 FROM ${vehicleAllocations} WHERE ${vehicleAllocations.ownerType} = 'sale' AND ${vehicleAllocations.ownerId} = ${sales.id}
    ) THEN ${vehicleSaleFinancialStatus(sql`${sales.vehicleId}`)} ELSE NULL END`,
    reference: sales.reference,
    version: sales.version,
    status: saleDraftStatusAt(Date.now()),
    expiresAt: sales.expiresAt,
    createdByRole: sales.createdByRole,
    customerName: customers.name,
    customerReference: customers.reference,
    customerActive: sql<boolean>`${customers.archivedAt} IS NULL`.mapWith(Boolean),
    hasCustomerAddress: sql<boolean>`COALESCE(length(trim(${customers.address})), 0) > 0`.mapWith(Boolean),
    hasCustomerId: sql<boolean>`EXISTS (
      SELECT 1 FROM ${customerIdDocuments} WHERE ${customerIdDocuments.customerId} = ${customers.id}
    )`.mapWith(Boolean),
    vehicleReference: vehicles.reference,
    vehicleMake: vehicles.make,
    vehicleModel: vehicles.model,
    hasChassis: sql<boolean>`COALESCE(length(trim(${vehicles.chassis})), 0) > 0`.mapWith(Boolean),
    branchArrivedAt: vehicles.branchArrivedAt,
    customsClearedAt: vehicles.customsClearedAt,
    needsCustomsClearance: sql<boolean>`EXISTS (
      SELECT 1 FROM ${vehicleImports} AS vehicle_import WHERE vehicle_import.vehicle_id = ${vehicles.id}
    )`.mapWith(Boolean),
    hasRepresentative: sql<boolean>`${sales.representativeId} IS NOT NULL`.mapWith(Boolean),
    representativeId: sales.representativeId,
    hasCommissionPolicy: sql<boolean>`EXISTS (
      SELECT 1 FROM sale_confirmations AS confirmation
      WHERE confirmation.sale_id = ${sales.id} AND confirmation.commission_policy_id IS NOT NULL
    )`.mapWith(Boolean),
    representativeName: users.name,
    approvedPriceBasisMinor: sql<number>`COALESCE(${vehicleApprovedPrices.amountMinor}, ${customerImportFinalPrices.amountMinor})`.mapWith(Number),
    importReference: vehicleImports.reference,
    canReviewDraft: sql<boolean>`
      EXISTS (
        SELECT 1 FROM ${vehicleAllocations}
        WHERE ${vehicleAllocations.vehicleId} = ${sales.vehicleId}
          AND ${vehicleAllocations.ownerType} = 'sale' AND ${vehicleAllocations.ownerId} = ${sales.id}
      ) AND (${sales.importId} IS NULL OR (
        ${vehicleImports.type} = 'customer_specific' AND ${vehicleImports.status} = 'purchased'
        AND ${vehicleImports.heldAt} IS NULL AND ${vehicleImports.cancelledAt} IS NULL AND ${vehicleImports.releasedAt} IS NULL
      ))
    `.mapWith(Boolean),
    sellingPriceMinor: sales.sellingPriceMinor,
    downPaymentMinor: sales.downPaymentMinor,
    advanceMinor: sql<number>`COALESCE(${sales.advanceMinor}, 0)`.mapWith(Number),
    transferredAdvanceMinor: sql<number>`COALESCE((
      SELECT SUM(${sql.raw(importPaymentNetAmountSql)}) FROM ${saleImportPaymentTransfers}
      JOIN ${importPayments} ON ${importPayments.id} = ${saleImportPaymentTransfers.paymentId}
      WHERE ${saleImportPaymentTransfers.saleId} = ${sales.id}
        AND ${importPayments.importId} = ${sales.importId}
        AND ${importPayments.stage} = 'advance' AND ${importPayments.status} = 'verified'
    ), 0)`.mapWith(Number),
    hasImportPaymentTransfers: sql<boolean>`EXISTS (
      SELECT 1 FROM ${saleImportPaymentTransfers} WHERE ${saleImportPaymentTransfers.saleId} = ${sales.id}
    )`.mapWith(Boolean),
    transferredDownPaymentMinor: sql<number>`COALESCE((
      SELECT SUM(${sql.raw(importPaymentNetAmountSql)}) FROM ${saleImportPaymentTransfers}
      JOIN ${importPayments} ON ${importPayments.id} = ${saleImportPaymentTransfers.paymentId}
      WHERE ${saleImportPaymentTransfers.saleId} = ${sales.id} AND ${importPayments.importId} = ${sales.importId}
        AND ${importPayments.stage} = 'down_payment' AND ${importPayments.status} = 'verified'
    ), 0)`.mapWith(Number),
    hasUntransferredVerifiedImportPayments: sql<boolean>`EXISTS (
      SELECT 1 FROM ${importPayments}
      WHERE ${importPayments.importId} = ${sales.importId} AND ${importPayments.status} = 'verified'
        AND (${importPayments.stage} = 'advance' OR NOT EXISTS (SELECT 1 FROM sale_confirmations WHERE sale_id = ${sales.id}))
        AND NOT EXISTS (
          SELECT 1 FROM ${saleImportPaymentTransfers}
          WHERE ${saleImportPaymentTransfers.paymentId} = ${importPayments.id}
            AND ${saleImportPaymentTransfers.saleId} = ${sales.id}
        )
    )`.mapWith(Boolean),
    finalSettlementSource: sales.finalSettlementSource,
    cancellationReason: sql<string | null>`(
      SELECT reason FROM ${businessAuditEvents} AS cancellation
      WHERE cancellation.entity_type = 'sale' AND cancellation.entity_id = ${sales.id}
        AND cancellation.action IN ('cancel_draft', 'authorize_confirmed_cancellation')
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
    finalBalanceDueDate: saleAgreements.finalBalanceDueDate,
  }).from(saleAgreements)
    .where(eq(saleAgreements.saleId, sale.id))
    .orderBy(desc(saleAgreements.uploadVersion))
    .get()
  const invoice = sale.status === 'confirmed' || sale.status === 'completed'
    || sale.status === 'cancellation_pending' || sale.status === 'cancelled'
    ? await db.select({
      id: saleInvoiceVersions.id,
      reference: saleInvoices.reference,
      version: saleInvoiceVersions.version,
      issuedAt: saleInvoiceVersions.issuedAt,
      sellingPriceMinor: saleInvoiceVersions.sellingPriceMinor,
    }).from(saleInvoices)
      .innerJoin(saleInvoiceVersions, eq(saleInvoiceVersions.invoiceId, saleInvoices.id))
      .where(eq(saleInvoices.saleId, sale.id))
      .orderBy(desc(saleInvoiceVersions.version))
      .get()
    : null
  const canRequestPriceRevision = session.role === 'ceo' && sale.status === 'confirmed' && !!invoice
  const latestPriceRevisionRequest = session.role === 'ceo' && invoice
    ? await db.select({
      id: salePriceRevisionRequests.id,
      sellingPriceMinor: salePriceRevisionRequests.sellingPriceMinor,
      downPaymentMinor: salePriceRevisionRequests.downPaymentMinor,
      finalSettlementSource: salePriceRevisionRequests.finalSettlementSource,
      requestedAt: salePriceRevisionRequests.requestedAt,
      decision: salePriceRevisionDecisions.decision,
      decisionReason: salePriceRevisionDecisions.reason,
    }).from(salePriceRevisionRequests)
      .leftJoin(salePriceRevisionDecisions, eq(salePriceRevisionDecisions.requestId, salePriceRevisionRequests.id))
      .where(eq(salePriceRevisionRequests.baseInvoiceVersionId, invoice.id))
      .orderBy(desc(salePriceRevisionRequests.requestedAt), desc(salePriceRevisionRequests.id))
      .get()
    : null
  const latestPriceRevisionEvidence = latestPriceRevisionRequest
    ? await db.select({ id: salePriceRevisionEvidence.id, submittedAt: salePriceRevisionEvidence.submittedAt })
      .from(salePriceRevisionEvidence)
      .where(eq(salePriceRevisionEvidence.requestId, latestPriceRevisionRequest.id))
      .orderBy(desc(salePriceRevisionEvidence.submittedAt), desc(salePriceRevisionEvidence.id))
      .get()
    : null

  const requiresNegotiatedPriceApproval = sale.sellingPriceMinor !== sale.approvedPriceBasisMinor
  const managerDraftApproved = sale.createdByRole !== 'manager'
    || decisions.some(row => row.kind === 'manager_draft' && row.decision === 'approve')
  const negotiatedPriceApproved = !requiresNegotiatedPriceApproval
    || decisions.some(row => row.kind === 'negotiated_price' && row.decision === 'approve')
  const now = Date.now()
  const applicablePolicy = sale.hasRepresentative
    ? await db.select({ id: commissionPolicies.id }).from(commissionPolicies)
      .where(lte(commissionPolicies.effectiveDate, formatColomboDateInput(now)))
      .orderBy(desc(commissionPolicies.effectiveDate)).get()
    : null
  const hasApplicableCommissionPolicy = applicablePolicy !== null
  const branchArrivalRecorded = sale.branchArrivedAt !== null && sale.branchArrivedAt <= now
  const customsClearanceRecorded = sale.customsClearedAt !== null && sale.customsClearedAt <= now
    && (sale.branchArrivedAt === null || sale.customsClearedAt <= sale.branchArrivedAt)
  const paymentTargets = salePaymentTargets(sale, sale.transferredAdvanceMinor)
  const verifiedPaymentTotals = invoice ? await saleVerifiedPaymentTotals(db, sale.id) : null
  const cancellationSettlement = sale.status === 'cancellation_pending' ? await readSaleCancellationSettlement(db, sale.id) : null

  return {
    ...sale,
    canReviewDraft: session.role === 'ceo' && sale.status === 'draft' && sale.canReviewDraft,
    canAuthorizeCancellation: session.role === 'ceo' && sale.status === 'confirmed',
    canFinalizeCancellation: session.role === 'ceo' && cancellationSettlement !== null
      && !cancellationSettlement.pendingPayments && !cancellationSettlement.unsettledPayments && !cancellationSettlement.unresolvedRefunds,
    cancellationSettlement,
    canTransferImportPayments: session.role === 'ceo' && (sale.status === 'draft' || sale.status === 'confirmed') && sale.canReviewDraft
      && sale.importReference !== null && sale.hasUntransferredVerifiedImportPayments,
    decisions,
    agreement: agreement ?? null,
    invoice: invoice ? {
      reference: invoice.reference, version: invoice.version, issuedAt: invoice.issuedAt, sellingPriceMinor: invoice.sellingPriceMinor,
    } : null,
    canRequestPriceRevision,
    latestPriceRevisionRequest: latestPriceRevisionRequest ?? null,
    latestPriceRevisionEvidence: latestPriceRevisionEvidence ?? null,
    finalBalanceMinor: paymentTargets.finalBalance.targetMinor,
    paymentTargets: invoice ? paymentTargets : null,
    verifiedPaymentTotals,
    requiresNegotiatedPriceApproval,
    confirmationChecks: [
      { label: 'Active registered customer', met: sale.customerActive },
      { label: 'Customer address', met: sale.hasCustomerAddress },
      { label: 'Customer ID document', met: sale.hasCustomerId },
      { label: 'Vehicle chassis number', met: sale.hasChassis },
      { label: 'Branch arrival', met: branchArrivalRecorded },
      ...(sale.needsCustomsClearance ? [{ label: 'Customs clearance', met: customsClearanceRecorded }] : []),
      { label: 'Vehicle allocation and import eligibility', met: sale.canReviewDraft },
      { label: 'Signed agreement for the current sale version', met: agreement?.saleVersion === sale.version },
      { label: 'Valid down payment and settlement plan', met: sale.downPaymentMinor > 0 && sale.advanceMinor + sale.downPaymentMinor <= sale.sellingPriceMinor },
      ...(sale.createdByRole === 'manager' ? [{ label: 'CEO approval of Manager-created draft', met: managerDraftApproved }] : []),
      ...(requiresNegotiatedPriceApproval ? [{ label: 'CEO negotiated price approval', met: negotiatedPriceApproved }] : []),
      ...(sale.importReference ? [
        { label: 'Required advance transferred', met: sale.transferredAdvanceMinor === sale.advanceMinor },
        { label: 'Transferred down payments within the agreed target', met: sale.transferredDownPaymentMinor <= sale.downPaymentMinor },
        { label: 'All verified import payments transferred', met: !sale.hasUntransferredVerifiedImportPayments },
      ] : []),
      ...(sale.hasRepresentative ? [{ label: 'Applicable commission policy', met: hasApplicableCommissionPolicy }] : []),
    ],
  }
})
