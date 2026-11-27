import { z } from 'zod'
import { readSalePaymentStatement } from '../../../services/sales/read-sale-payment-statement'
import { paymentStatementPdfResponse } from '../../../utils/payment-statement-pdf-response'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const statement = await readSalePaymentStatement(db, id.data)
  if (!statement) throw createError({ statusCode: 404, statusMessage: 'Confirmed sale not found' })

  return paymentStatementPdfResponse(statement)
})
