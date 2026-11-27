import { z } from 'zod'
import { readImportPaymentStatement } from '../../../services/imports/read-import-payment-statement'
import { paymentStatementPdfResponse } from '../../../utils/payment-statement-pdf-response'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  const result = await readImportPaymentStatement(db, id.data)
  if (!result) throw createError({ statusCode: 404, statusMessage: 'Confirmed or purchased customer import not found' })
  if ('linkedSaleId' in result) return sendRedirect(event, `/api/sales/${result.linkedSaleId}/payment-statement.pdf`)
  return paymentStatementPdfResponse(result.statement)
})
