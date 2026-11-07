import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { customerImportTerms } from './customer-import-terms'
import { users } from './users'

export const customerImportAgreements = sqliteTable('customer_import_agreements', {
  id: text('id').primaryKey().notNull(),
  importId: text('import_id').notNull().references(() => customerImportTerms.importId),
  importVersion: integer('import_version').notNull(),
  objectKey: text('object_key').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  submittedBy: text('submitted_by').notNull().references(() => users.id),
  submittedAt: integer('submitted_at').notNull(),
}, table => [
  uniqueIndex('customer_import_agreements_version_unique').on(table.importId, table.importVersion),
  uniqueIndex('customer_import_agreements_object_key_unique').on(table.objectKey),
  check('customer_import_agreements_size_valid', sql`
    typeof(${table.sizeBytes}) = 'integer' AND ${table.sizeBytes} BETWEEN 1 AND 5000000
  `),
])
