import { z } from 'zod'
import { approveCommissionPayout } from '../../../../services/commissions/approve-commission-payout'
import { requireLocalRole } from '../../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const result = await approveCommissionPayout(db, session.id, id.data)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Commission is not earned or payout approval already exists' })
  setResponseStatus(event, 201)
  return result
})
