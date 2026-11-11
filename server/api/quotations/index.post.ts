import { createQuotationDraftSchema } from '../../../shared/validation/quotation'
import { createQuotationDraft } from '../../services/quotations/create-quotation-draft'
import { requireLocalRole } from '../../utils/local-role-guard'
import { readAuthJson } from '../../utils/read-auth-json'
import { createValidationError } from '../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const input = createQuotationDraftSchema().safeParse(await readAuthJson(event, 56_000))
  if (!input.success) {
    throw createValidationError('quotations.createDraft', input.error, {
      customerId: 'Select an active registered customer.',
      vehicleId: 'Select an inventory vehicle.',
      vehicleRequirements: 'Enter vehicle requirements of up to 2,000 characters.',
      quotedPrice: 'Enter a positive LKR amount.',
      validThrough: 'Enter today or a future Sri Lanka date.',
      advance: 'Enter a positive advance for an import quotation.',
      downPayment: 'Enter a down payment that fits within the price after any advance.',
    })
  }

  const draft = await createQuotationDraft(db, session.id, input.data)
  if (!draft) {
    throw createError({ statusCode: 409, statusMessage: 'Customer, vehicle, validity date, or session is no longer eligible' })
  }
  setResponseStatus(event, 201)
  return draft
})
