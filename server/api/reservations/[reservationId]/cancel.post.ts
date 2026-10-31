import { z } from 'zod'
import { cancelReservation } from '../../../services/reservations/cancel-reservation'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

const cancelSchema = z.strictObject({ reason: z.string().trim().min(1).max(500) })

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'reservationId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid reservation ID' })
  }

  const input = cancelSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('reservations.cancel', input.error, {
      reason: 'Enter a cancellation reason of up to 500 characters.',
    })
  }

  if (!await cancelReservation(db, session.id, id.data, input.data.reason)) {
    throw createError({ statusCode: 409, statusMessage: 'Reservation or session no longer eligible for cancellation' })
  }

  setResponseStatus(event, 204)
  return null
})
