import { z } from 'zod'
import { cancelSaleDraftSchema } from '../../../../shared/validation/sale'
import { authorizeSaleCancellation } from '../../../services/sales/authorize-sale-cancellation'
import { readAuthJson } from '../../../utils/read-auth-json'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const sale = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const input = cancelSaleDraftSchema.safeParse(await readAuthJson(event))
  if (!sale.success || !input.success) throw createError({ statusCode: 400, statusMessage: 'Provide a valid sale and cancellation reason' })

  const result = await authorizeSaleCancellation(db, session.id, sale.data, input.data.reason)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'The sale is no longer eligible for cancellation authorization' })
  return result
})
