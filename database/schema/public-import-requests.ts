import { sql } from 'drizzle-orm'
import { check, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { enquiries } from './enquiries'

export const publicImportRequests = sqliteTable('public_import_requests', {
  enquiryId: text('enquiry_id').primaryKey().notNull().references(() => enquiries.id),
  vehicleRequirements: text('vehicle_requirements').notNull(),
}, table => [
  check('public_import_requests_requirements_valid', sql`length(trim(${table.vehicleRequirements})) > 0`),
])
