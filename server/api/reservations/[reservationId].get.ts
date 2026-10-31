import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { customers } from '../../../database/schema/customers'
import { reservations } from '../../../database/schema/reservations'
import { users } from '../../../database/schema/users'
import { vehicles } from '../../../database/schema/vehicles'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'reservationId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid reservation ID' })
  }

  const reservation = await db.select({
    reference: reservations.reference,
    status: reservations.status,
    createdAt: reservations.createdAt,
    expiresAt: reservations.expiresAt,
    notes: reservations.notes,
    creatorName: users.name,
    customerId: customers.id,
    customerReference: customers.reference,
    customerName: customers.name,
    vehicleId: vehicles.id,
    vehicleReference: vehicles.reference,
  }).from(reservations)
    .innerJoin(users, eq(users.id, reservations.createdBy))
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .innerJoin(vehicles, eq(vehicles.id, reservations.vehicleId))
    .where(eq(reservations.id, id.data))
    .get()

  if (!reservation) {
    throw createError({ statusCode: 404, statusMessage: 'Reservation not found' })
  }

  return reservation
})
