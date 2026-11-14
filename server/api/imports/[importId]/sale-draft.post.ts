import { z } from 'zod'
import { createLinkedImportSaleDraft } from '../../../services/sales/create-linked-import-sale-draft'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'

const linkedSaleSchema = z.strictObject({ version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1) })

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  const input = linkedSaleSchema.safeParse(await readAuthJson(event))
  if (!id.success || !input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Provide a valid import ID and version' })
  }

  const sale = await createLinkedImportSaleDraft(db, session.id, id.data, input.data.version)
  if (!sale) {
    throw createError({ statusCode: 409, statusMessage: 'Check import version, final price, arrival, and vehicle allocation' })
  }
  setResponseStatus(event, 201)
  return sale
})
