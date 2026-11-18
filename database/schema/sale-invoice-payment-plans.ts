import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { saleInvoiceVersions } from './sale-invoices'

export const saleInvoicePaymentPlans = sqliteTable('sale_invoice_payment_plans', {
  invoiceVersionId: text('invoice_version_id').primaryKey().notNull().references(() => saleInvoiceVersions.id),
  advanceMinor: integer('advance_minor').notNull(),
  downPaymentMinor: integer('down_payment_minor').notNull(),
  finalSettlementSource: text('final_settlement_source', { enum: ['customer', 'finance_company', 'both'] }).notNull(),
}, table => [
  check('sale_invoice_payment_plans_amounts_valid', sql`
    typeof(${table.advanceMinor}) = 'integer' AND ${table.advanceMinor} BETWEEN 0 AND 9007199254740991
    AND typeof(${table.downPaymentMinor}) = 'integer'
    AND ${table.downPaymentMinor} BETWEEN 1 AND 9007199254740991 - ${table.advanceMinor}
  `),
  check('sale_invoice_payment_plans_source_valid', sql`${table.finalSettlementSource} IN ('customer', 'finance_company', 'both')`),
])
