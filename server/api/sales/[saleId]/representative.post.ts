import { z } from 'zod'
import { assignSaleRepresentativeSchema } from '../../../../shared/validation/sale-representative'
import { assignSaleRepresentative } from '../../../services/commissions/assign-sale-representative'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const input = assignSaleRepresentativeSchema.safeParse(await readAuthJson(event))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Select another Representative and enter a reason' })
  if (!await assignSaleRepresentative(db, session.id, id.data, input.data)) {
    throw createError({ statusCode: 409, statusMessage: 'Reload the sale and check its Representative, historical policy and handover status' })
  }
  setResponseStatus(event, 204)
  return null
})
