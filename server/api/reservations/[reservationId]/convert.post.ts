import { z } from 'zod'
import { convertReservationToSaleSchema } from '../../../../shared/validation/sale'
import { convertReservationToSale } from '../../../services/sales/convert-reservation-to-sale'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'reservationId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid reservation ID' })

  const input = convertReservationToSaleSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('reservations.convertToSale', input.error, {
      downPayment: 'Enter a positive LKR down payment.',
      finalSettlementSource: 'Select customer, finance company, or both.',
    })
  }

  const result = await convertReservationToSale(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Check the active reservation, vehicle allocation, and down payment against the latest approved price' })
  }
  setResponseStatus(event, 201)
  return result
})
