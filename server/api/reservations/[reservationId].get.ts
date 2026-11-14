import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { customers } from '../../../database/schema/customers'
import { reservations } from '../../../database/schema/reservations'
import { sales } from '../../../database/schema/sales'
import { users } from '../../../database/schema/users'
import { vehicleApprovedPrices } from '../../../database/schema/vehicle-approved-prices'
import { vehicles } from '../../../database/schema/vehicles'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'reservationId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid reservation ID' })
  }

  const canViewSale = session.role === 'ceo' || session.role === 'manager'
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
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
    approvedPriceId: canViewSale ? vehicleApprovedPrices.id : sql<null>`NULL`,
    approvedPriceMinor: canViewSale ? vehicleApprovedPrices.amountMinor : sql<null>`NULL`,
    saleId: canViewSale ? sales.id : sql<null>`NULL`,
    saleReference: canViewSale ? sales.reference : sql<null>`NULL`,
  }).from(reservations)
    .innerJoin(users, eq(users.id, reservations.createdBy))
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .innerJoin(vehicles, eq(vehicles.id, reservations.vehicleId))
    .leftJoin(sales, eq(sales.reservationId, reservations.id))
    .leftJoin(vehicleApprovedPrices, eq(vehicleApprovedPrices.id, sql<string>`(
      SELECT price.id FROM ${vehicleApprovedPrices} AS price
      WHERE price.vehicle_id = ${vehicles.id} ORDER BY price.vehicle_version DESC LIMIT 1
    )`))
    .where(eq(reservations.id, id.data))
    .get()

  if (!reservation) {
    throw createError({ statusCode: 404, statusMessage: 'Reservation not found' })
  }

  return reservation
})
