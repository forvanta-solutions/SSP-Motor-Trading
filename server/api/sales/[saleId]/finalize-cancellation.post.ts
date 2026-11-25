import { z } from 'zod'
import { finalizeSaleCancellation } from '../../../services/sales/finalize-sale-cancellation'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })

  const result = await finalizeSaleCancellation(db, session.id, id.data)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Check the cancellation authorization, payment settlement, refunds, and vehicle allocation' })
  return result
})
