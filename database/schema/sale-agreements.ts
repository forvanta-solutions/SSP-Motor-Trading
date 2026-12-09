import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { sales } from './sales'
import { users } from './users'

export const saleAgreements = sqliteTable('sale_agreements', {
  id: text('id').primaryKey().notNull(),
  saleId: text('sale_id').notNull().references(() => sales.id),
  saleVersion: integer('sale_version').notNull(),
  uploadVersion: integer('upload_version').notNull(),
  objectKey: text('object_key').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  signedAt: integer('signed_at').notNull(),
  finalBalanceDueDate: text('final_balance_due_date'),
  submittedBy: text('submitted_by').notNull().references(() => users.id),
  submittedAt: integer('submitted_at').notNull(),
}, table => [
  uniqueIndex('sale_agreements_sale_upload_unique').on(table.saleId, table.uploadVersion),
  uniqueIndex('sale_agreements_object_key_unique').on(table.objectKey),
  check('sale_agreements_size_valid', sql`typeof(${table.sizeBytes}) = 'integer' AND ${table.sizeBytes} BETWEEN 1 AND 5000000`),
  check('sale_agreements_date_valid', sql`typeof(${table.signedAt}) = 'integer' AND ${table.signedAt} <= ${table.submittedAt}`),
  check('sale_agreements_due_date_valid', sql`${table.finalBalanceDueDate} IS NULL OR (${table.finalBalanceDueDate} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')`),
])
