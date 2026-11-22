import { desc, eq, sql } from 'drizzle-orm'
import { importPayments } from '../../../database/schema/import-payments'
import { paymentRefundDecisions, paymentRefundExecutions, paymentRefunds } from '../../../database/schema/payment-refunds'
import { salePayments } from '../../../database/schema/sale-payments'
import { refundPaymentReferenceSchema } from '../../../shared/validation/payment-refund'
import { saleDraftListSchema } from '../../../shared/validation/sale'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db } = await requireLocalRole(event, ['ceo'])
  const query = getQuery(event)
  const payment = refundPaymentReferenceSchema.safeParse(query.paymentReference)
  const page = saleDraftListSchema.shape.page.safeParse(query.page)
  if (!payment.success || !page.success) throw createError({ statusCode: 400, statusMessage: 'Provide a valid payment reference and page' })

  const rows = await db.select({
    id: paymentRefunds.id,
    reference: paymentRefunds.reference,
    amountMinor: paymentRefunds.amountMinor,
    reason: paymentRefunds.reason,
    authorizedAt: paymentRefunds.authorizedAt,
    executedAt: paymentRefundExecutions.executedAt,
    decision: paymentRefundDecisions.decision,
    decisionReason: paymentRefundDecisions.reason,
  }).from(paymentRefunds)
    .leftJoin(paymentRefundExecutions, eq(paymentRefundExecutions.refundId, paymentRefunds.id))
    .leftJoin(paymentRefundDecisions, eq(paymentRefundDecisions.refundId, paymentRefunds.id))
    .where(sql`(
      ${paymentRefunds.salePaymentId} = (SELECT ${salePayments.id} FROM ${salePayments} WHERE ${salePayments.reference} = ${payment.data})
      OR ${paymentRefunds.importPaymentId} = (SELECT ${importPayments.id} FROM ${importPayments} WHERE ${importPayments.reference} = ${payment.data})
    )`)
    .orderBy(desc(paymentRefunds.authorizedAt), desc(paymentRefunds.id))
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  return { refunds: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
