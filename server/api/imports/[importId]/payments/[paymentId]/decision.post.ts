import { z } from 'zod'
import { decideCashImportAdvanceSchema } from '../../../../../../shared/validation/import-advance-payment'
import { decideCashImportPayment } from '../../../../../services/imports/decide-cash-import-payment'
import { requireLocalRole } from '../../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../../utils/read-auth-json'
import { createValidationError } from '../../../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const importId = z.uuid().safeParse(getRouterParam(event, 'importId'))
  const paymentId = z.uuid().safeParse(getRouterParam(event, 'paymentId'))
  if (!importId.success || !paymentId.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import or payment ID' })
  }

  const input = decideCashImportAdvanceSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.decideCashAdvance', input.error, {
      decision: 'Select verify or reject.',
      reason: 'Enter a decision reason of up to 500 characters.',
    })
  }

  const result = await decideCashImportPayment(db, session.id, importId.data, paymentId.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Payment is no longer eligible for this decision' })
  }
  return result
})
