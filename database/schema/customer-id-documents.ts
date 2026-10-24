import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { customers } from './customers'
import { users } from './users'

export const customerIdDocuments = sqliteTable('customer_id_documents', {
  id: text('id').primaryKey().notNull(),
  customerId: text('customer_id').notNull().references(() => customers.id),
  version: integer('version').notNull(),
  objectKey: text('object_key').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  submittedBy: text('submitted_by').notNull().references(() => users.id),
  submittedAt: integer('submitted_at').notNull(),
}, table => [
  uniqueIndex('customer_id_documents_customer_version_unique').on(table.customerId, table.version),
  uniqueIndex('customer_id_documents_object_key_unique').on(table.objectKey),
  check('customer_id_documents_version_valid', sql`
    typeof(${table.version}) = 'integer' AND ${table.version} BETWEEN 1 AND 9007199254740991
  `),
  check('customer_id_documents_size_valid', sql`
    typeof(${table.sizeBytes}) = 'integer' AND ${table.sizeBytes} BETWEEN 1 AND 5000000
  `),
  check('customer_id_documents_object_key_required', sql`length(trim(${table.objectKey})) > 0`),
])
