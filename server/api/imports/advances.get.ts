import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { customerImportTerms } from '../../../database/schema/customer-import-terms'
import { importPaymentDecisions } from '../../../database/schema/import-payment-decisions'
import { importPayments } from '../../../database/schema/import-payments'
import { vehicleImports } from '../../../database/schema/vehicle-imports'
import { importAdvanceLookupSchema } from '../../../shared/validation/import-advance-payment'
import { importAdvanceCollectionSql, importDownPaymentCollectionSql, importPaymentReviewSql } from '../../services/imports/import-advance-collection-sql'
import { importPaymentNetAmountSql } from '../../services/imports/import-payment-net-amount-sql'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const query = importAdvanceLookupSchema.safeParse(getQuery(event))
  if (!query.success) {
    throw createError({ statusCode: 400, statusMessage: 'Enter a valid import reference and page' })
  }
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const { reference, page, stage } = query.data
  const eligibleImport = and(
    eq(vehicleImports.reference, reference),
    eq(vehicleImports.type, 'customer_specific'),
    inArray(vehicleImports.status, ['confirmed', 'purchased']),
  )

  const [[summary], rows] = await db.batch([
    db.select({
      id: vehicleImports.id,
      reference: vehicleImports.reference,
      status: vehicleImports.status,
      cancelledAt: vehicleImports.cancelledAt,
      canCollectAdvance: sql<boolean>`${sql.raw(importAdvanceCollectionSql)}`.mapWith(Boolean),
      canCollectDownPayment: sql<boolean>`${sql.raw(importAdvanceCollectionSql)} AND ${sql.raw(importDownPaymentCollectionSql)}`.mapWith(Boolean),
      canReviewPayments: sql<boolean>`${sql.raw(importPaymentReviewSql)}`.mapWith(Boolean),
      canVerifyDownPayment: sql<boolean>`${sql.raw(importPaymentReviewSql)} AND ${sql.raw(importDownPaymentCollectionSql)}`.mapWith(Boolean),
      requiredMinor: stage === 'advance' ? customerImportTerms.advanceMinor : customerImportTerms.downPaymentMinor,
      verifiedMinor: sql<number>`COALESCE(SUM(CASE WHEN ${importPayments.status} = 'verified' THEN ${sql.raw(importPaymentNetAmountSql)} END), 0)`.mapWith(Number),
      pendingMinor: sql<number>`COALESCE(SUM(CASE WHEN ${importPayments.status} = 'pending' THEN ${importPayments.amountMinor} END), 0)`.mapWith(Number),
    }).from(vehicleImports)
      .innerJoin(customerImportTerms, eq(customerImportTerms.importId, vehicleImports.id))
      .leftJoin(importPayments, and(eq(importPayments.importId, vehicleImports.id), eq(importPayments.stage, stage)))
      .where(eligibleImport)
      .groupBy(vehicleImports.id),
    db.select({
      id: importPayments.id,
      reference: importPayments.reference,
      receiptReference: importPaymentDecisions.receiptReference,
      status: importPayments.status,
      amountMinor: importPayments.amountMinor,
      paidAt: importPayments.paidAt,
      method: importPayments.method,
      chequeClearedAt: importPaymentDecisions.chequeClearedAt,
      hasEvidence: sql<boolean>`${importPayments.evidenceObjectKey} IS NOT NULL`.mapWith(Boolean),
      recordedByCurrentUser: sql<boolean>`${importPayments.recordedBy} = ${session.userId}`.mapWith(Boolean),
    }).from(importPayments)
      .innerJoin(vehicleImports, eq(vehicleImports.id, importPayments.importId))
      .leftJoin(importPaymentDecisions, eq(importPaymentDecisions.paymentId, importPayments.id))
      .where(and(eligibleImport, eq(importPayments.stage, stage)))
      .orderBy(desc(importPayments.recordedAt), desc(importPayments.id))
      .limit(pageSize + 1)
      .offset((page - 1) * pageSize),
  ])
  if (!summary) {
    throw createError({ statusCode: 404, statusMessage: 'Customer import not found' })
  }

  return {
    import: { ...summary, stage, remainingMinor: summary.requiredMinor - summary.verifiedMinor },
    payments: rows.slice(0, pageSize),
    hasNextPage: rows.length > pageSize,
  }
})
