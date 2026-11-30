import { z } from 'zod'
import { saveHandoverSchema } from '../../../../shared/validation/handover'
import { saveHandover } from '../../../services/sales/save-handover'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })

  const input = saveHandoverSchema.safeParse(await readAuthJson(event))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Check the handover details and checklist' })

  const result = await saveHandover(db, session.id, id.data, input.data)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Reload the handover and check that the sale is still confirmed and a collector ID has been provided' })
  return result
})
