import { z } from 'zod'
import { cancelSaleDraftSchema } from '../../../../shared/validation/sale'
import { cancelSaleDraft } from '../../../services/sales/cancel-sale-draft'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })

  const input = cancelSaleDraftSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('sales.cancelDraft', input.error, {
      reason: 'Enter a cancellation reason of up to 500 characters.',
    })
  }
  const sale = await cancelSaleDraft(db, session.id, id.data, input.data.reason)
  if (!sale) {
    throw createError({ statusCode: 409, statusMessage: 'Sale draft is no longer eligible for cancellation' })
  }
  return sale
})
