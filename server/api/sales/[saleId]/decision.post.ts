import { z } from 'zod'
import { decideSaleDraftSchema } from '../../../../shared/validation/sale'
import { decideSaleDraft } from '../../../services/sales/decide-sale-draft'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })

  const input = decideSaleDraftSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('sales.decideDraft', input.error, {
      version: 'Reload the sale draft to get its current version.',
      kind: 'Select the approval type.',
      decision: 'Select approve or reject.',
      reason: 'Enter a decision reason of up to 500 characters.',
    })
  }
  const result = await decideSaleDraft(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Check current draft, required approval, and existing decision' })
  }
  return result
})
