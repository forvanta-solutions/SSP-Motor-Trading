import { and, desc, eq, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { customers } from '../../../database/schema/customers'
import { reservationExpiryReminders } from '../../../database/schema/reservation-expiry-reminders'
import { reservations } from '../../../database/schema/reservations'
import { vehicles } from '../../../database/schema/vehicles'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25
const pageSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000))
const searchSchema = z.string().trim().max(32)
const statusSchema = z.enum(['all', ...reservations.status.enumValues])

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const query = getQuery(event)
  const page = pageSchema.safeParse(query.page ?? '1')
  const search = searchSchema.safeParse(query.search ?? '')
  const filter = statusSchema.safeParse(query.status ?? 'all')
  if (!page.success || !search.success || !filter.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid reservation list parameters' })
  }

  const term = search.data.toUpperCase()
  const rows = await db.select({
    id: reservations.id,
    reference: reservations.reference,
    customerName: customers.name,
    customerReference: customers.reference,
    vehicleId: vehicles.id,
    vehicleReference: vehicles.reference,
    status: reservations.status,
    expiresAt: reservations.expiresAt,
    expiryReminder: sql<boolean>`
      ${reservationExpiryReminders.queuedAt} IS NOT NULL
      AND ${reservations.status} = 'active'
      AND ${reservations.expiresAt} > ${Date.now()}
    `.mapWith(Boolean),
  }).from(reservations)
    .innerJoin(customers, eq(customers.id, reservations.customerId))
    .innerJoin(vehicles, eq(vehicles.id, reservations.vehicleId))
    .leftJoin(reservationExpiryReminders, and(
      eq(reservationExpiryReminders.reservationId, reservations.id),
      eq(reservationExpiryReminders.expiresAt, reservations.expiresAt),
    ))
    .where(and(filter.data === 'all' ? undefined : eq(reservations.status, filter.data), term ? or(
      sql`instr(${reservations.reference}, ${term}) > 0`,
      sql`instr(${customers.reference}, ${term}) > 0`,
      sql`instr(${vehicles.reference}, ${term}) > 0`,
    ) : undefined))
    .orderBy(desc(reservations.createdAt), desc(reservations.id))
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  return { reservations: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
