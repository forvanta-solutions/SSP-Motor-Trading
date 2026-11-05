import { z } from 'zod'
import { releaseCompanyStockImportSchema } from '../../../../shared/validation/vehicle-import'
import { releaseCompanyStockImport } from '../../../services/imports/release-company-stock-import'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  }

  const input = releaseCompanyStockImportSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.releaseCompanyStock', input.error, {
      version: 'Reload the import to get its current version.',
      reason: 'Enter a release reason of up to 500 characters.',
    })
  }

  const result = await releaseCompanyStockImport(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Import or vehicle is no longer eligible for release' })
  }
  return result
})
