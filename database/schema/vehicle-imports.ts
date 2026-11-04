import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './users'

export const vehicleImports = sqliteTable('vehicle_imports', {
  id: text('id').primaryKey().notNull(),
  reference: text('reference').notNull(),
  type: text('type', { enum: ['company_stock'] }).notNull(),
  status: text('status', { enum: ['draft', 'confirmed'] }).notNull(),
  version: integer('version').notNull().default(1),
  vehicleRequirements: text('vehicle_requirements').notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
}, table => [
  uniqueIndex('vehicle_imports_reference_unique').on(table.reference),
  check('vehicle_imports_type_valid', sql`${table.type} = 'company_stock'`),
  check('vehicle_imports_status_valid', sql`${table.status} IN ('draft', 'confirmed')`),
  check('vehicle_imports_version_valid', sql`typeof(${table.version}) = 'integer' AND ${table.version} >= 1`),
  check('vehicle_imports_requirements_present', sql`length(trim(${table.vehicleRequirements})) > 0`),
])
