import { z } from 'zod'
import { readHandoverReadiness } from '../../../../services/sales/read-handover-readiness'
import { requireLocalRole } from '../../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  return await readHandoverReadiness(db, id.data)
})
