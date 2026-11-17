import { z } from 'zod'
import { confirmSale } from '../../../services/sales/confirm-sale'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'

const confirmSaleSchema = z.strictObject({ version: z.number().int().positive() })

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const input = confirmSaleSchema.safeParse(await readAuthJson(event))
  if (!id.success || !input.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID or draft version' })

  const result = await confirmSale(db, session.id, id.data, input.data.version)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Reload the draft and verify its confirmation checklist' })
  return result
})
