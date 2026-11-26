import { z } from 'zod'
import { createCashImportDownPaymentSchema } from '../../../../shared/validation/import-advance-payment'
import { recordCashImportPayment } from '../../../services/imports/record-cash-import-payment'
import { readAuthJson } from '../../../utils/read-auth-json'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  const input = createCashImportDownPaymentSchema().safeParse(await readAuthJson(event))
  if (!id.success || !input.success) throw createError({ statusCode: 400, statusMessage: 'Check the import, amount, payment date, and backdate reason' })

  const payment = await recordCashImportPayment(db, session.id, id.data, input.data)
  if (!payment) throw createError({ statusCode: 409, statusMessage: 'Check import eligibility, remaining down payment, and existing submission' })
  setResponseStatus(event, 201)
  return payment
})
