import { createDirectSaleDraftSchema } from '../../../shared/validation/sale'
import { createDirectSaleDraft } from '../../services/sales/create-direct-sale-draft'
import { requireLocalRole } from '../../utils/local-role-guard'
import { readAuthJson } from '../../utils/read-auth-json'
import { createValidationError } from '../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const input = createDirectSaleDraftSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('sales.createDirectDraft', input.error, {
      customerId: 'Select an active customer.',
      vehicleId: 'Select a vehicle.',
      representativeId: 'Select an active representative or leave it blank.',
      sellingPrice: 'Enter a positive LKR amount.',
      downPayment: 'Enter a positive down payment within the selling price.',
      finalSettlementSource: 'Select customer, finance company, or both.',
    })
  }
  const sale = await createDirectSaleDraft(db, session.id, input.data)
  if (!sale) {
    throw createError({ statusCode: 409, statusMessage: 'Check vehicle availability, approved price, customer, and representative' })
  }
  setResponseStatus(event, 201)
  return sale
})
