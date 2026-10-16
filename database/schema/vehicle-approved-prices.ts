import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './users'
import { vehicles } from './vehicles'

export const vehicleApprovedPrices = sqliteTable('vehicle_approved_prices', {
  id: text('id').primaryKey().notNull(),
  vehicleId: text('vehicle_id').notNull().references(() => vehicles.id),
  vehicleVersion: integer('vehicle_version').notNull(),
  amountMinor: integer('amount_minor').notNull(),
  approvedBy: text('approved_by').notNull().references(() => users.id),
  approvedAt: integer('approved_at').notNull(),
  reason: text('reason').notNull(),
}, table => [
  uniqueIndex('vehicle_approved_prices_vehicle_version_unique').on(table.vehicleId, table.vehicleVersion),
  check('vehicle_approved_prices_valid_version', sql`
    typeof(${table.vehicleVersion}) = 'integer' AND ${table.vehicleVersion} BETWEEN 1 AND 9007199254740991
  `),
  check('vehicle_approved_prices_valid_amount', sql`
    typeof(${table.amountMinor}) = 'integer' AND ${table.amountMinor} BETWEEN 1 AND 9007199254740991
  `),
  check('vehicle_approved_prices_reason_required', sql`length(trim(${table.reason})) > 0`),
])
