import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './users'
import { vehicles } from './vehicles'

export const vehicleImports = sqliteTable('vehicle_imports', {
  id: text('id').primaryKey().notNull(),
  reference: text('reference').notNull(),
  type: text('type', { enum: ['company_stock', 'customer_specific'] }).notNull(),
  status: text('status', { enum: ['draft', 'confirmed', 'purchased'] }).notNull(),
  version: integer('version').notNull().default(1),
  vehicleId: text('vehicle_id').references(() => vehicles.id),
  purchasedAt: integer('purchased_at'),
  billOfLadingApprovedAt: integer('bill_of_lading_approved_at'),
  releasedAt: integer('released_at'),
  heldAt: integer('held_at'),
  cancelledAt: integer('cancelled_at'),
  trackingRevokedAt: integer('tracking_revoked_at'),
  vehicleRequirements: text('vehicle_requirements').notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
}, table => [
  uniqueIndex('vehicle_imports_reference_unique').on(table.reference),
  uniqueIndex('vehicle_imports_vehicle_unique').on(table.vehicleId),
  check('vehicle_imports_type_valid', sql`${table.type} IN ('company_stock', 'customer_specific')`),
  check('vehicle_imports_status_valid', sql`${table.status} IN ('draft', 'confirmed', 'purchased')`),
  check('vehicle_imports_purchase_valid', sql`
    (${table.status} = 'purchased' AND ${table.vehicleId} IS NOT NULL AND typeof(${table.purchasedAt}) = 'integer')
    OR (${table.status} <> 'purchased' AND ${table.vehicleId} IS NULL AND ${table.purchasedAt} IS NULL)
  `),
  check('vehicle_imports_version_valid', sql`typeof(${table.version}) = 'integer' AND ${table.version} >= 1`),
  check('vehicle_imports_requirements_present', sql`length(trim(${table.vehicleRequirements})) > 0`),
])
