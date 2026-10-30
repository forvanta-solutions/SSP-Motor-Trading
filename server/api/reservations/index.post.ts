import { createReservationSchema } from '../../../shared/validation/reservation'
import { createReservation } from '../../services/reservations/create-reservation'
import { requireLocalRole } from '../../utils/local-role-guard'
import { readAuthJson } from '../../utils/read-auth-json'
import { createValidationError } from '../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const input = createReservationSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('reservations.create', input.error, {
      customerId: 'Select a customer.',
      vehicleId: 'Select a vehicle.',
      expiryDate: 'Enter a valid expiry date.',
      expiryTime: 'Enter an expiry time in Sri Lanka time.',
      notes: 'Enter notes of up to 500 characters.',
    })
  }

  if (input.data.expiresAt <= Date.now()) {
    throw createError({ statusCode: 400, statusMessage: 'Reservation expiry must be in the future' })
  }

  const reservation = await createReservation(db, session.id, input.data)
  if (!reservation) {
    throw createError({ statusCode: 409, statusMessage: 'Customer, vehicle, session, or expiry no longer eligible' })
  }

  setResponseStatus(event, 201)
  return reservation
})
