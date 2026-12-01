import { z } from 'zod'
import { decideCommissionPayoutSchema } from '../../../../../../../shared/validation/commission-payout'
import { decideCommissionPayout } from '../../../../../../services/commissions/decide-commission-payout'
import { requireLocalRole } from '../../../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const saleId = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const payoutId = z.uuid().safeParse(getRouterParam(event, 'payoutId'))
  const input = decideCommissionPayoutSchema.safeParse(await readAuthJson(event))
  if (!saleId.success || !payoutId.success || !input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Check the payout and decision details' })
  }
  if (!await decideCommissionPayout(db, session.id, saleId.data, payoutId.data, input.data)) {
    throw createError({ statusCode: 409, statusMessage: 'Payout is no longer eligible for this decision' })
  }
  setResponseStatus(event, 204)
  return null
})
