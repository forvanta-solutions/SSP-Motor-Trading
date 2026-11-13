import { z } from 'zod'
import { cancelQuotationSchema } from '../../../../shared/validation/quotation'
import { cancelQuotation } from '../../../services/quotations/cancel-quotation'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'quotationId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid quotation ID' })

  const input = cancelQuotationSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('quotations.cancel', input.error, {
      revision: 'Reload the quotation to get its current revision.',
      reason: 'Enter a cancellation reason of up to 500 characters.',
    })
  }
  const result = await cancelQuotation(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Quotation revision is no longer eligible for cancellation' })
  }
  return result
})
