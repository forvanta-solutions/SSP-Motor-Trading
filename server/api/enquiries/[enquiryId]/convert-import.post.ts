import { z } from 'zod'
import { createCustomerImportSchema } from '../../../../shared/validation/vehicle-import'
import { createCustomerImport } from '../../../services/imports/create-customer-import'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const enquiryId = z.uuid().safeParse(getRouterParam(event, 'enquiryId'))
  const input = createCustomerImportSchema.safeParse(await readAuthJson(event, 8192))
  if (!enquiryId.success || !input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import conversion request' })
  }
  const draft = await createCustomerImport(db, session.id, input.data, enquiryId.data)
  if (!draft) {
    throw createError({ statusCode: 409, statusMessage: 'Request, customer or session changed; reload before converting' })
  }
  setResponseStatus(event, 201)
  return draft
})
