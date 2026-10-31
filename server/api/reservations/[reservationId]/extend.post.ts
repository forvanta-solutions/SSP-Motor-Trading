import { z } from 'zod'
import { extendReservationSchema } from '../../../../shared/validation/reservation'
import { extendReservation } from '../../../services/reservations/extend-reservation'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'reservationId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid reservation ID' })
  }

  const input = extendReservationSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('reservations.extend', input.error, {
      expiryDate: 'Enter a valid expiry date.',
      expiryTime: 'Enter an expiry time in Sri Lanka time.',
      expectedExpiry: 'Reload the reservation and try again.',
      reason: 'Enter an extension reason of up to 500 characters.',
    })
  }

  const { expectedExpiry, expiresAt, reason } = input.data
  if (expiresAt <= expectedExpiry) {
    throw createError({ statusCode: 400, statusMessage: 'New expiry must be later than the current expiry' })
  }

  if (!await extendReservation(db, session.id, id.data, expectedExpiry, expiresAt, reason)) {
    throw createError({ statusCode: 409, statusMessage: 'Reservation or session changed, or reservation expired' })
  }

  return { expiresAt }
})
