import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { saleConfirmations } from '../../../../../database/schema/sale-confirmations'
import type { SalePaymentHistoryPage, SalePaymentHistoryRow } from '../../../../../shared/types/sale-payment-history'
import { saleDraftListSchema } from '../../../../../shared/validation/sale'
import { requireLocalRole } from '../../../../utils/local-role-guard'

const pageSize = 25

export default defineEventHandler(async (event): Promise<SalePaymentHistoryPage> => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const sale = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const page = saleDraftListSchema.shape.page.safeParse(getQuery(event).page)
  if (!sale.success || !page.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID or page' })

  const confirmation = await db.select({ saleId: saleConfirmations.saleId }).from(saleConfirmations)
    .where(eq(saleConfirmations.saleId, sale.data)).get()
  if (!confirmation) throw createError({ statusCode: 404, statusMessage: 'Confirmed sale not found' })

  const { results } = await db.$client.prepare(`
    WITH history AS (
      SELECT payment.id, payment.reference, decision.receipt_reference AS receiptReference, payment.stage,
        payment.payer, payment.payer_name AS payerName, payment.method, payment.status,
        payment.amount_minor AS amountMinor, payment.paid_at AS paidAt, payment.recorded_at AS recordedAt, 'sale' AS source
      FROM sale_payments AS payment
      LEFT JOIN sale_payment_decisions AS decision ON decision.payment_id = payment.id
      WHERE payment.sale_id = ?
      UNION ALL
      SELECT payment.id, payment.reference, decision.receipt_reference, payment.stage,
        payment.payer, NULL, payment.method, payment.status,
        payment.amount_minor, payment.paid_at, payment.recorded_at, 'import'
      FROM sale_import_payment_transfers AS transfer
      JOIN import_payments AS payment ON payment.id = transfer.payment_id
      JOIN sales ON sales.id = transfer.sale_id AND sales.import_id = payment.import_id
      LEFT JOIN import_payment_decisions AS decision ON decision.payment_id = payment.id
      WHERE transfer.sale_id = ?
    )
    SELECT id, reference, receiptReference, stage, payer, payerName, method, status, amountMinor, paidAt, source
    FROM history ORDER BY recordedAt DESC, id DESC, source DESC LIMIT ? OFFSET ?
  `).bind(sale.data, sale.data, pageSize + 1, (page.data - 1) * pageSize).all<SalePaymentHistoryRow>()

  return { payments: results.slice(0, pageSize), hasNextPage: results.length > pageSize }
})
