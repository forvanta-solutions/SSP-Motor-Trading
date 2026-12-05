import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { enquiries } from './enquiries'
import { vehicles } from './vehicles'

export const appointmentRequests = sqliteTable('appointment_requests', {
  enquiryId: text('enquiry_id').primaryKey().notNull().references(() => enquiries.id),
  kind: text('kind', { enum: ['showroom', 'test_drive'] }).notNull(),
  vehicleId: text('vehicle_id').references(() => vehicles.id),
  preferredAt: integer('preferred_at').notNull(),
  notes: text('notes'),
}, table => [
  check('appointment_kind_valid', sql`${table.kind} IN ('showroom', 'test_drive')`),
  check('appointment_vehicle_valid', sql`${table.kind} = 'showroom' OR ${table.vehicleId} IS NOT NULL`),
  check('appointment_preferred_at_valid', sql`typeof(${table.preferredAt}) = 'integer' AND ${table.preferredAt} > 0`),
])
