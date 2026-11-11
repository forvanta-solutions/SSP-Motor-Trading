import { z } from 'zod'
import { decideQuotationSchema } from '../../../../shared/validation/quotation'
import { decideQuotation } from '../../../services/quotations/decide-quotation'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'quotationId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid quotation ID' })
  }

  const input = decideQuotationSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('quotations.decide', input.error, {
      revision: 'Reload the quotation to get its current revision.',
      decision: 'Select approve or reject.',
      reason: 'Enter a decision reason of up to 500 characters.',
    })
  }

  const result = await decideQuotation(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Check the quotation revision, validity, and price approval requirements' })
  }
  return result
})
