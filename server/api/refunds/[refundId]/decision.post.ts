import { z } from 'zod'
import { decidePaymentRefundSchema } from '../../../../shared/validation/payment-refund'
import { decidePaymentRefund } from '../../../services/payments/decide-payment-refund'
import { readAuthJson } from '../../../utils/read-auth-json'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const refund = z.uuid().safeParse(getRouterParam(event, 'refundId'))
  const input = decidePaymentRefundSchema.safeParse(await readAuthJson(event))
  if (!refund.success || !input.success) throw createError({ statusCode: 400, statusMessage: 'Provide a valid refund, decision, and reason' })

  const result = await decidePaymentRefund(db, session.id, refund.data, input.data)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Check the refund execution, existing decision, and refundable amount' })
  return result
})
