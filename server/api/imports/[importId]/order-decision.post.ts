import { z } from 'zod'
import { decideImportOrderSchema } from '../../../../shared/validation/vehicle-import'
import { decideImportOrder } from '../../../services/imports/decide-import-order'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  }

  const input = decideImportOrderSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.orderDecision', input.error, {
      version: 'Reload the draft to get its current version.',
      decision: 'Select approve or reject.',
      reason: 'Enter a reason of up to 500 characters.',
    })
  }

  const result = await decideImportOrder(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Import draft or session is no longer eligible for this decision' })
  }
  return result
})
