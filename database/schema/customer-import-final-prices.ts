import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { customerImportTerms } from './customer-import-terms'
import { users } from './users'

export const customerImportFinalPrices = sqliteTable('customer_import_final_prices', {
  id: text('id').primaryKey().notNull(),
  importId: text('import_id').notNull().references(() => customerImportTerms.importId),
  amountMinor: integer('amount_minor').notNull(),
  approvedBy: text('approved_by').notNull().references(() => users.id),
  approvedAt: integer('approved_at').notNull(),
  reason: text('reason').notNull(),
}, table => [
  uniqueIndex('customer_import_final_prices_import_unique').on(table.importId),
  check('customer_import_final_prices_amount_valid', sql`
    typeof(${table.amountMinor}) = 'integer' AND ${table.amountMinor} BETWEEN 1 AND 9007199254740991
  `),
  check('customer_import_final_prices_reason_present', sql`length(trim(${table.reason})) > 0`),
])
