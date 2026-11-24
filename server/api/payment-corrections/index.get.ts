import { desc, sql } from 'drizzle-orm'
import { importPayments } from '../../../database/schema/import-payments'
import { paymentCorrections } from '../../../database/schema/payment-corrections'
import { salePayments } from '../../../database/schema/sale-payments'
import { paymentReferenceSchema } from '../../../shared/validation/payment-reference'
import { saleDraftListSchema } from '../../../shared/validation/sale'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db } = await requireLocalRole(event, ['ceo'])
  const query = getQuery(event)
  const payment = paymentReferenceSchema.safeParse(query.paymentReference)
  const page = saleDraftListSchema.shape.page.safeParse(query.page)
  if (!payment.success || !page.success) throw createError({ statusCode: 400, statusMessage: 'Provide a valid payment reference and page' })

  const rows = await db.select({
    id: paymentCorrections.id,
    kind: paymentCorrections.kind,
    amountDeltaMinor: paymentCorrections.amountDeltaMinor,
    correctedDescription: paymentCorrections.correctedDescription,
    reason: paymentCorrections.reason,
    authorizedAt: paymentCorrections.authorizedAt,
  }).from(paymentCorrections)
    .where(sql`(
      ${paymentCorrections.salePaymentId} = (SELECT ${salePayments.id} FROM ${salePayments} WHERE ${salePayments.reference} = ${payment.data})
      OR ${paymentCorrections.importPaymentId} = (SELECT ${importPayments.id} FROM ${importPayments} WHERE ${importPayments.reference} = ${payment.data})
    )`)
    .orderBy(desc(paymentCorrections.authorizedAt), desc(paymentCorrections.id))
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  return { corrections: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
