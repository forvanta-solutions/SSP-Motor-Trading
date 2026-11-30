import { z } from 'zod'
import { reviewHandoverSchema } from '../../../../../shared/validation/handover'
import { reviewHandover } from '../../../../services/sales/review-handover'
import { requireLocalRole } from '../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const input = reviewHandoverSchema.safeParse(await readAuthJson(event))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Enter a valid decision and rejection reason' })
  if (!await reviewHandover(db, session.id, id.data, input.data)) {
    throw createError({ statusCode: 409, statusMessage: 'Reload the handover and check its submission and current version' })
  }
  setResponseStatus(event, 204)
  return null
})
