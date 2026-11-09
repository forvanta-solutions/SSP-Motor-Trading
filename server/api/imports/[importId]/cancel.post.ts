import { z } from 'zod'
import { cancelImportSchema } from '../../../../shared/validation/vehicle-import'
import { cancelImport } from '../../../services/imports/cancel-import'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  }

  const input = cancelImportSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.cancel', input.error, {
      version: 'Reload the import to get its current version.',
      reason: 'Enter a cancellation reason of up to 500 characters.',
    })
  }
  const result = await cancelImport(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Import or version is no longer eligible for cancellation' })
  }
  return result
})
