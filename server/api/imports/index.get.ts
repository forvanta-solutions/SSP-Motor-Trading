import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import { customerImportAgreements } from '../../../database/schema/customer-import-agreements'
import { customerImportFinalPrices } from '../../../database/schema/customer-import-final-prices'
import { customerImportTerms } from '../../../database/schema/customer-import-terms'
import { customers } from '../../../database/schema/customers'
import { importPaymentDecisions } from '../../../database/schema/import-payment-decisions'
import { importPayments } from '../../../database/schema/import-payments'
import { importPaymentNetAmountSql } from '../../services/imports/import-payment-net-amount-sql'
import { importShipments } from '../../../database/schema/import-shipments'
import { vehicleImports } from '../../../database/schema/vehicle-imports'
import { vehicles } from '../../../database/schema/vehicles'
import { companyStockImportListSchema } from '../../../shared/validation/vehicle-import'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const query = companyStockImportListSchema.safeParse(getQuery(event))
  if (!query.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import list parameters' })
  }

  const { page, search, status, type } = query.data
  const canViewPrices = session.role === 'ceo' && type === 'customer_specific' && status === 'purchased'
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const rows = await db.select({
    id: vehicleImports.id,
    reference: vehicleImports.reference,
    type: vehicleImports.type,
    customerReference: customers.reference,
    priceBasis: canViewPrices ? customerImportTerms.priceBasis : sql<null>`NULL`,
    agreedPriceMinor: canViewPrices ? customerImportTerms.sellingPriceMinor : sql<null>`NULL`,
    minimumPriceMinor: canViewPrices
      ? sql<number | null>`${customerImportTerms.advanceMinor} + ${customerImportTerms.downPaymentMinor}`.mapWith(Number)
      : sql<null>`NULL`,
    finalPriceMinor: canViewPrices ? customerImportFinalPrices.amountMinor : sql<null>`NULL`,
    hasSignedAgreement: session.role === 'ceo' && type === 'customer_specific'
      ? sql<boolean>`EXISTS (
        SELECT 1 FROM ${customerImportAgreements} WHERE ${customerImportAgreements.importId} = ${vehicleImports.id}
      )`.mapWith(Boolean)
      : sql<null>`NULL`,
    status: vehicleImports.status,
    heldAt: vehicleImports.heldAt,
    cancelledAt: vehicleImports.cancelledAt,
    trackingRevokedAt: session.role === 'ceo' && type === 'customer_specific'
      ? vehicleImports.trackingRevokedAt
      : sql<null>`NULL`,
    canRecordPurchase: sql<boolean>`
      ${vehicleImports.status} = 'confirmed' AND ${vehicleImports.heldAt} IS NULL AND ${vehicleImports.cancelledAt} IS NULL AND (
        ${vehicleImports.type} = 'company_stock' OR (
          ${customers.id} IS NOT NULL AND ${customers.archivedAt} IS NULL
          AND ${customerImportTerms.advanceMinor} = COALESCE((
            SELECT SUM(${sql.raw(importPaymentNetAmountSql)}) FROM ${importPayments}
            JOIN ${importPaymentDecisions} ON ${importPaymentDecisions.paymentId} = ${importPayments.id}
            WHERE ${importPayments.importId} = ${vehicleImports.id}
              AND ${importPayments.stage} = 'advance' AND ${importPayments.payer} = 'customer'
              AND ${importPayments.status} = 'verified' AND ${importPaymentDecisions.decision} = 'verify'
          ), 0)
        )
      )
    `.mapWith(Boolean),
    vehicleId: vehicleImports.vehicleId,
    billOfLadingApprovedAt: vehicleImports.billOfLadingApprovedAt,
    shipmentMethod: importShipments.method,
    shippedAt: importShipments.shippedAt,
    arrivedInSriLankaAt: importShipments.arrivedInSriLankaAt,
    customsClearedAt: vehicles.customsClearedAt,
    branchArrivedAt: vehicles.branchArrivedAt,
    releasedAt: vehicleImports.releasedAt,
    version: vehicleImports.version,
    vehicleRequirements: vehicleImports.vehicleRequirements,
    createdAt: vehicleImports.createdAt,
  }).from(vehicleImports)
    .leftJoin(customerImportTerms, eq(customerImportTerms.importId, vehicleImports.id))
    .leftJoin(customerImportFinalPrices, eq(customerImportFinalPrices.importId, vehicleImports.id))
    .leftJoin(customers, eq(customers.id, customerImportTerms.customerId))
    .leftJoin(importShipments, eq(importShipments.importId, vehicleImports.id))
    .leftJoin(vehicles, eq(vehicles.id, vehicleImports.vehicleId))
    .where(and(
      eq(vehicleImports.type, type),
      status === 'cancelled' ? isNotNull(vehicleImports.cancelledAt) : isNull(vehicleImports.cancelledAt),
      status === 'cancelled' ? undefined : eq(vehicleImports.status, status === 'completed' ? 'purchased' : status),
      status === 'cancelled' ? undefined : status === 'completed' ? isNotNull(vehicleImports.releasedAt) : isNull(vehicleImports.releasedAt),
      search ? sql`instr(${vehicleImports.reference}, ${search}) > 0` : undefined,
    ))
    .orderBy(desc(vehicleImports.createdAt), desc(vehicleImports.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize)

  const imports = rows.slice(0, pageSize).map(row => ({
    ...row,
    status: row.cancelledAt !== null ? 'cancelled' as const : row.releasedAt !== null ? 'completed' as const : row.status,
  }))
  return { imports, hasNextPage: rows.length > pageSize }
})
