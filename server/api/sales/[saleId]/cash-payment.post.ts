import { z } from 'zod'
import { createCashSalePaymentSchema } from '../../../../shared/validation/sale-payment'
import { recordCashSalePayment } from '../../../services/sales/record-cash-sale-payment'
import { readAuthJson } from '../../../utils/read-auth-json'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const saleId = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const input = createCashSalePaymentSchema().safeParse(await readAuthJson(event))
  if (!saleId.success || !input.success) throw createError({ statusCode: 400, statusMessage: 'Check the sale ID and payment details' })

  const payment = await recordCashSalePayment(db, session.id, saleId.data, input.data)
  if (!payment) throw createError({ statusCode: 409, statusMessage: 'Check the sale status, approved payer, remaining stage amount, and existing submission' })
  setResponseStatus(event, 201)
  return payment
})
