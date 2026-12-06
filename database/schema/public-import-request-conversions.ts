import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { publicImportRequests } from './public-import-requests'
import { users } from './users'
import { vehicleImports } from './vehicle-imports'

export const publicImportRequestConversions = sqliteTable('public_import_request_conversions', {
  enquiryId: text('enquiry_id').primaryKey().notNull().references(() => publicImportRequests.enquiryId),
  importId: text('import_id').notNull().references(() => vehicleImports.id),
  convertedBy: text('converted_by').notNull().references(() => users.id),
  convertedAt: integer('converted_at').notNull(),
}, table => [uniqueIndex('public_import_request_conversions_import_unique').on(table.importId)])
