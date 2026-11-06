import { createCustomerImportSchema } from '../../../shared/validation/vehicle-import'
import { createCustomerImport } from '../../services/imports/create-customer-import'
import { requireLocalRole } from '../../utils/local-role-guard'
import { readAuthJson } from '../../utils/read-auth-json'
import { createValidationError } from '../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const input = createCustomerImportSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.createCustomerSpecific', input.error, {
      type: 'Select the customer-specific import type.',
      customerId: 'Select a registered customer.',
      vehicleRequirements: 'Enter vehicle requirements of up to 2,000 characters.',
      priceBasis: 'Select fixed or estimated.',
      sellingPrice: 'Enter a positive LKR selling price.',
      advance: 'Enter a positive LKR advance.',
      downPayment: 'Enter a positive down payment that fits within the price after the advance.',
      downPaymentTiming: 'Enter the agreed down payment timing.',
      finalSettlementSource: 'Select customer, finance company, or both.',
    })
  }

  const draft = await createCustomerImport(db, session.id, input.data)
  if (!draft) {
    throw createError({ statusCode: 409, statusMessage: 'Customer or session is no longer eligible' })
  }

  setResponseStatus(event, 201)
  return draft
})
