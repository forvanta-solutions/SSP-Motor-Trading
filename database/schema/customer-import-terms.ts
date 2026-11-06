import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { customers } from './customers'
import { vehicleImports } from './vehicle-imports'

export const customerImportTerms = sqliteTable('customer_import_terms', {
  importId: text('import_id').primaryKey().notNull().references(() => vehicleImports.id),
  customerId: text('customer_id').notNull().references(() => customers.id),
  priceBasis: text('price_basis', { enum: ['fixed', 'estimated'] }).notNull(),
  sellingPriceMinor: integer('selling_price_minor').notNull(),
  advanceMinor: integer('advance_minor').notNull(),
  downPaymentMinor: integer('down_payment_minor').notNull(),
  downPaymentTiming: text('down_payment_timing').notNull(),
  finalSettlementSource: text('final_settlement_source', { enum: ['customer', 'finance_company', 'both'] }).notNull(),
}, table => [
  index('customer_import_terms_customer_idx').on(table.customerId),
  check('customer_import_terms_price_basis_valid', sql`${table.priceBasis} IN ('fixed', 'estimated')`),
  check('customer_import_terms_amounts_valid', sql`
    typeof(${table.sellingPriceMinor}) = 'integer' AND ${table.sellingPriceMinor} BETWEEN 1 AND 9007199254740991
    AND typeof(${table.advanceMinor}) = 'integer' AND ${table.advanceMinor} > 0
    AND typeof(${table.downPaymentMinor}) = 'integer' AND ${table.downPaymentMinor} > 0
    AND ${table.downPaymentMinor} <= ${table.sellingPriceMinor} - ${table.advanceMinor}
  `),
  check('customer_import_terms_timing_present', sql`length(trim(${table.downPaymentTiming})) > 0`),
  check('customer_import_terms_source_valid', sql`${table.finalSettlementSource} IN ('customer', 'finance_company', 'both')`),
])
