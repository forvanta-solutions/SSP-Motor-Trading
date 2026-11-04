import { z } from 'zod'
import { decideImportBillOfLadingSchema } from '../../../../shared/validation/vehicle-import'
import { decideImportBillOfLading } from '../../../services/imports/decide-import-bill-of-lading'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  }

  const input = decideImportBillOfLadingSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.billOfLading', input.error, {
      version: 'Reload the import to get its current version.',
      decision: 'Select approve or reject.',
      decisionDate: 'Enter a valid decision date.',
      notes: 'Enter notes of up to 500 characters.',
    })
  }

  if (Date.parse(`${input.data.decisionDate}T00:00:00+05:30`) > Date.now()) {
    throw createError({ statusCode: 400, statusMessage: 'Decision date cannot be in the future' })
  }

  const result = await decideImportBillOfLading(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Check the import version, purchase date, and existing approval' })
  }
  return result
})
