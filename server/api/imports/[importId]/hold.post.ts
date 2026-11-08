import { z } from 'zod'
import { changeImportHoldSchema } from '../../../../shared/validation/vehicle-import'
import { changeImportHold } from '../../../services/imports/change-import-hold'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  }

  const input = changeImportHoldSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.changeHold', input.error, {
      version: 'Reload the import to get its current version.',
      action: 'Select hold or resume.',
      reason: 'Enter a reason of up to 500 characters.',
    })
  }

  const result = await changeImportHold(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Import or version is no longer eligible for this hold action' })
  }
  return result
})
