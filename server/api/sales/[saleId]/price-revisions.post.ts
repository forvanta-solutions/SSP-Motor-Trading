import { z } from 'zod'
import { requestSalePriceRevisionSchema } from '../../../../shared/validation/sale'
import { requestSalePriceRevision } from '../../../services/sales/request-sale-price-revision'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const sale = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!sale.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const input = requestSalePriceRevisionSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('sales.requestPriceRevision', input.error, {
      invoiceVersion: 'Reload the sale to get the current invoice version.',
      sellingPrice: 'Enter a valid proposed price in LKR.',
      downPayment: 'Enter a positive down payment within the proposed selling price.',
      finalSettlementSource: 'Select the planned final settlement source.',
      reason: 'Enter a revision reason of up to 500 characters.',
    })
  }
  const result = await requestSalePriceRevision(db, session.id, sale.data, input.data)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Check the current invoice, proposed price, and payment plan' })
  setResponseStatus(event, 201)
  return result
})
