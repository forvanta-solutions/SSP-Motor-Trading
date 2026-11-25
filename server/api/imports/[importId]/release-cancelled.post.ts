import { z } from 'zod'
import { releaseImportSchema } from '../../../../shared/validation/vehicle-import'
import { releaseCancelledCustomerImport } from '../../../services/imports/release-cancelled-customer-import'
import { readAuthJson } from '../../../utils/read-auth-json'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  const input = releaseImportSchema.safeParse(await readAuthJson(event))
  if (!id.success || !input.success) throw createError({ statusCode: 400, statusMessage: 'Provide a valid import, version, and release reason' })

  const result = await releaseCancelledCustomerImport(db, session.id, id.data, input.data)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Check the cancelled import, vehicle allocation, and financial settlement' })
  return result
})
