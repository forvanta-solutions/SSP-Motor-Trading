import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { users } from './users'
import { vehicleImports } from './vehicle-imports'

export const importShipments = sqliteTable('import_shipments', {
  importId: text('import_id').primaryKey().notNull().references(() => vehicleImports.id),
  method: text('method', { enum: ['roro', 'container'] }).notNull(),
  shippedAt: integer('shipped_at').notNull(),
  notes: text('notes'),
  recordedBy: text('recorded_by').notNull().references(() => users.id),
  recordedAt: integer('recorded_at').notNull(),
  arrivedInSriLankaAt: integer('arrived_in_sri_lanka_at'),
}, table => [
  check('import_shipments_method_valid', sql`${table.method} IN ('roro', 'container')`),
  check('import_shipments_dates_valid', sql`typeof(${table.shippedAt}) = 'integer' AND ${table.shippedAt} <= ${table.recordedAt}`),
])
