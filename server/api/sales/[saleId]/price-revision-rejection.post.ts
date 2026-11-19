import { z } from 'zod'
import { rejectSalePriceRevision } from '../../../services/sales/reject-sale-price-revision'
import { readAuthJson } from '../../../utils/read-auth-json'
import { requireLocalRole } from '../../../utils/local-role-guard'

const rejectionSchema = z.strictObject({ requestId: z.uuid(), reason: z.string().trim().min(1).max(500) })

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const sale = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const input = rejectionSchema.safeParse(await readAuthJson(event))
  if (!sale.success || !input.success) throw createError({ statusCode: 400, statusMessage: 'Provide a valid sale, request, and rejection reason' })

  const result = await rejectSalePriceRevision(db, session.id, sale.data, input.data.requestId, input.data.reason)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'The price revision request is no longer eligible' })
  return result
})
