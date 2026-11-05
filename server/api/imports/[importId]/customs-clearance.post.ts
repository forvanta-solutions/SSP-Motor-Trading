import { z } from 'zod'
import { recordCustomsClearanceSchema } from '../../../../shared/validation/vehicle-import'
import { recordCustomsClearance } from '../../../services/imports/record-customs-clearance'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  }

  const input = recordCustomsClearanceSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.recordCustomsClearance', input.error, {
      version: 'Reload the import to get its current version.',
      clearanceDate: 'Enter a valid clearance date.',
      notes: 'Enter notes of up to 500 characters.',
    })
  }

  if (Date.parse(`${input.data.clearanceDate}T00:00:00+05:30`) > Date.now()) {
    throw createError({ statusCode: 400, statusMessage: 'Clearance date cannot be in the future' })
  }

  const result = await recordCustomsClearance(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Check the arrival dates, existing customs clearance, and import version' })
  }
  return result
})
