import { z } from 'zod'
import { submitHandover } from '../../../../services/sales/submit-handover'
import { requireLocalRole } from '../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const input = z.strictObject({ version: z.number().int().positive() }).safeParse(await readAuthJson(event))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Invalid handover version' })
  if (!await submitHandover(db, session.id, id.data, input.data.version)) {
    throw createError({ statusCode: 409, statusMessage: 'Reload the handover and complete its checklist, arrival, clearance and delivery details before submitting' })
  }
  setResponseStatus(event, 204)
  return null
})
