import { authorizePaymentRefundSchema } from '../../../shared/validation/payment-refund'
import { authorizePaymentRefund } from '../../services/payments/authorize-payment-refund'
import { readAuthJson } from '../../utils/read-auth-json'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const input = authorizePaymentRefundSchema.safeParse(await readAuthJson(event))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Provide a valid payment reference, refund amount, and reason' })

  const refund = await authorizePaymentRefund(db, session.id, input.data)
  if (!refund) throw createError({ statusCode: 409, statusMessage: 'Check that the payment is verified and has enough refundable funds' })
  setResponseStatus(event, 201)
  return refund
})
