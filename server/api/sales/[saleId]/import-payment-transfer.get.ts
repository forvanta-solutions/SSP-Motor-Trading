import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { importPaymentDecisions } from '../../../../database/schema/import-payment-decisions'
import { importPayments } from '../../../../database/schema/import-payments'
import { saleImportPaymentTransfers } from '../../../../database/schema/sale-import-payment-transfers'
import { sales } from '../../../../database/schema/sales'
import { saleDraftListSchema } from '../../../../shared/validation/sale'
import { requireLocalRole } from '../../../utils/local-role-guard'

const pageSize = 25

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const page = saleDraftListSchema.shape.page.safeParse(getQuery(event).page)
  if (!id.success || !page.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID or page' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const sale = await db.select({ importId: sales.importId }).from(sales)
    .where(and(eq(sales.id, id.data), eq(sales.status, 'draft'))).get()
  if (!sale?.importId) throw createError({ statusCode: 404, statusMessage: 'Linked sale draft not found' })

  const rows = await db.select({
    id: importPayments.id,
    reference: importPayments.reference,
    receiptReference: importPaymentDecisions.receiptReference,
    amountMinor: importPayments.amountMinor,
    paidAt: importPayments.paidAt,
  }).from(importPayments)
    .innerJoin(importPaymentDecisions, eq(importPaymentDecisions.paymentId, importPayments.id))
    .leftJoin(saleImportPaymentTransfers, eq(saleImportPaymentTransfers.paymentId, importPayments.id))
    .where(and(
      eq(importPayments.importId, sale.importId), eq(importPayments.stage, 'advance'),
      eq(importPayments.payer, 'customer'), eq(importPayments.status, 'verified'),
      eq(importPaymentDecisions.decision, 'verify'), isNotNull(importPaymentDecisions.receiptReference),
      isNull(saleImportPaymentTransfers.paymentId),
    ))
    .orderBy(asc(importPayments.paidAt), asc(importPayments.id))
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)
  return { payments: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
