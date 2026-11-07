import { z } from 'zod'
import { createCashImportAdvanceSchema } from '../../../../shared/validation/import-advance-payment'
import { recordCashImportAdvance } from '../../../services/imports/record-cash-import-advance'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  }

  const input = createCashImportAdvanceSchema().safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.recordCashAdvance', input.error, {
      submissionId: 'Use a valid payment submission ID.',
      amount: 'Enter a positive LKR amount with up to two decimal places.',
      paymentDate: 'Enter a valid payment date that is today or earlier.',
      backdateReason: 'Enter a reason for recording a past payment date.',
    })
  }

  const payment = await recordCashImportAdvance(db, session.id, id.data, input.data)
  if (!payment) {
    throw createError({ statusCode: 409, statusMessage: 'Check the confirmed import, remaining advance, and existing submission' })
  }
  setResponseStatus(event, 201)
  return payment
})
