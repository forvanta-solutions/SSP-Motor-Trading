import { z } from 'zod'
import { approveImportPaymentTransferSchema } from '../../../../shared/validation/sale'
import { approveImportPaymentTransfer } from '../../../services/sales/approve-import-payment-transfer'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })

  const input = approveImportPaymentTransferSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('sales.approveImportPaymentTransfer', input.error, {
      version: 'Reload the linked sale to get its current version.',
      paymentIds: 'Select between 1 and 50 distinct verified payments.',
      reason: 'Enter an approval reason of up to 500 characters.',
    })
  }
  const result = await approveImportPaymentTransfer(db, session.id, id.data, input.data)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Check the sale, payment eligibility, existing transfers, and remaining stage targets' })
  return result
})
