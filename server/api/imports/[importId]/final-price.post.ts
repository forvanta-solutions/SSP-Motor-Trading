import { z } from 'zod'
import { approveCustomerImportFinalPriceSchema } from '../../../../shared/validation/vehicle-import'
import { approveCustomerImportFinalPrice } from '../../../services/imports/approve-customer-import-final-price'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  }

  const input = approveCustomerImportFinalPriceSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.approveFinalPrice', input.error, {
      version: 'Reload the import to get its current version.',
      amount: 'Enter a positive LKR selling price.',
      reason: 'Enter an approval reason of up to 500 characters.',
    })
  }

  const result = await approveCustomerImportFinalPrice(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Check branch arrival, import allocation, agreed price, and payment plan' })
  }
  return result
})
