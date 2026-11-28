import { z } from 'zod'
import { approveSalePriceRevision } from '../../../services/sales/approve-sale-price-revision'
import { readAuthJson } from '../../../utils/read-auth-json'
import { requireLocalRole } from '../../../utils/local-role-guard'

const approvalSchema = z.strictObject({ requestId: z.uuid(), reason: z.string().trim().min(1).max(500) })

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const sale = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const input = approvalSchema.safeParse(await readAuthJson(event))
  if (!sale.success || !input.success) throw createError({ statusCode: 400, statusMessage: 'Provide a valid sale, request, and approval reason' })
  const result = await approveSalePriceRevision(db, session.id, sale.data, input.data.requestId, input.data.reason)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Check the current invoice, agreement evidence, payment arrangement and pending payments' })
  return result
})
