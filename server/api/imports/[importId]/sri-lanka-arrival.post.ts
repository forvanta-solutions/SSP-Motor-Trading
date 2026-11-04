import { z } from 'zod'
import { recordSriLankaArrivalSchema } from '../../../../shared/validation/vehicle-import'
import { recordSriLankaArrival } from '../../../services/imports/record-sri-lanka-arrival'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  }

  const input = recordSriLankaArrivalSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.recordSriLankaArrival', input.error, {
      version: 'Reload the import to get its current version.',
      arrivalDate: 'Enter a valid arrival date.',
      notes: 'Enter notes of up to 500 characters.',
    })
  }

  if (Date.parse(`${input.data.arrivalDate}T00:00:00+05:30`) > Date.now()) {
    throw createError({ statusCode: 400, statusMessage: 'Arrival date cannot be in the future' })
  }

  const result = await recordSriLankaArrival(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Check the shipment date, existing arrival, and import version' })
  }
  return result
})
