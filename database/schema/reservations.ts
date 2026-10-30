import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { customers } from './customers'
import { users } from './users'
import { vehicles } from './vehicles'

export const reservations = sqliteTable('reservations', {
  id: text('id').primaryKey().notNull(),
  reference: text('reference').notNull(),
  customerId: text('customer_id').notNull().references(() => customers.id),
  vehicleId: text('vehicle_id').notNull().references(() => vehicles.id),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
  status: text('status', { enum: ['active', 'expired', 'cancelled', 'converted'] }).notNull().default('active'),
  notes: text('notes'),
}, table => [
  uniqueIndex('reservations_reference_unique').on(table.reference),
  index('reservations_status_expiry_idx').on(table.status, table.expiresAt),
  index('reservations_customer_status_idx').on(table.customerId, table.status),
  index('reservations_vehicle_idx').on(table.vehicleId),
  check('reservations_status_valid', sql`${table.status} IN ('active', 'expired', 'cancelled', 'converted')`),
  check('reservations_expiry_valid', sql`
    typeof(${table.createdAt}) = 'integer' AND typeof(${table.expiresAt}) = 'integer'
    AND ${table.expiresAt} > ${table.createdAt}
  `),
])
