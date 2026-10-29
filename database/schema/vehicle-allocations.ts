import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { vehicles } from './vehicles'

// This table holds the current claim. The owning workflow retains its history.
export const vehicleAllocations = sqliteTable('vehicle_allocations', {
  vehicleId: text('vehicle_id').primaryKey().notNull().references(() => vehicles.id),
  ownerType: text('owner_type', { enum: ['reservation', 'customer-import', 'sale'] }).notNull(),
  ownerId: text('owner_id').notNull(),
  acquiredAt: integer('acquired_at').notNull(),
}, table => [
  check('vehicle_allocations_owner_type_valid', sql`${table.ownerType} IN ('reservation', 'customer-import', 'sale')`),
  check('vehicle_allocations_owner_id_required', sql`length(trim(${table.ownerId})) > 0`),
])
