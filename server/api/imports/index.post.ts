import { createCompanyStockImportSchema } from '../../../shared/validation/vehicle-import'
import { createCompanyStockImport } from '../../services/imports/create-company-stock-import'
import { requireLocalRole } from '../../utils/local-role-guard'
import { readAuthJson } from '../../utils/read-auth-json'
import { createValidationError } from '../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const input = createCompanyStockImportSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.create', input.error, {
      type: 'Select the company-stock import type.',
      vehicleRequirements: 'Enter vehicle requirements of up to 2,000 characters.',
    })
  }

  const draft = await createCompanyStockImport(db, session.id, input.data.vehicleRequirements)
  if (!draft) {
    throw createError({ statusCode: 403, statusMessage: 'Import creation is no longer authorized' })
  }

  setResponseStatus(event, 201)
  return draft
})
