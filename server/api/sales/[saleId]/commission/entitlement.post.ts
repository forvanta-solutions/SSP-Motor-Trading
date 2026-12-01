import { z } from 'zod'
import { decideInactiveCommissionEntitlementSchema } from '../../../../../shared/validation/inactive-commission-entitlement'
import { decideInactiveEntitlement } from '../../../../services/commissions/decide-inactive-entitlement'
import { requireLocalRole } from '../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const input = decideInactiveCommissionEntitlementSchema.safeParse(await readAuthJson(event))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Enter a decision and reason' })
  if (!await decideInactiveEntitlement(db, session.id, id.data, input.data)) {
    throw createError({ statusCode: 409, statusMessage: 'Reload the commission and check the Representative and decision state' })
  }
  setResponseStatus(event, 204)
  return null
})
