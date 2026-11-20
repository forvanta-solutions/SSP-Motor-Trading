import { z } from 'zod'
import { decideCashSalePaymentSchema } from '../../../../../../shared/validation/sale-payment'
import { decideCashSalePayment } from '../../../../../services/sales/decide-cash-sale-payment'
import { readAuthJson } from '../../../../../utils/read-auth-json'
import { requireLocalRole } from '../../../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const sale = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const payment = z.uuid().safeParse(getRouterParam(event, 'paymentId'))
  const input = decideCashSalePaymentSchema.safeParse(await readAuthJson(event))
  if (!sale.success || !payment.success || !input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Check the sale, payment, and decision details' })
  }

  const result = await decideCashSalePayment(db, session.id, sale.data, payment.data, input.data)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Payment is no longer eligible for this decision' })
  return result
})
