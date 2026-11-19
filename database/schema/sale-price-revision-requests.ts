import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { saleInvoiceVersions } from './sale-invoices'
import { users } from './users'

export const salePriceRevisionRequests = sqliteTable('sale_price_revision_requests', {
  id: text('id').primaryKey().notNull(),
  baseInvoiceVersionId: text('base_invoice_version_id').notNull().references(() => saleInvoiceVersions.id),
  sellingPriceMinor: integer('selling_price_minor').notNull(),
  downPaymentMinor: integer('down_payment_minor').notNull(),
  finalSettlementSource: text('final_settlement_source', { enum: ['customer', 'finance_company', 'both'] }).notNull(),
  reason: text('reason').notNull(),
  requestedBy: text('requested_by').notNull().references(() => users.id),
  requestedAt: integer('requested_at').notNull(),
}, table => [
  index('sale_price_revision_requests_base_idx').on(table.baseInvoiceVersionId),
  check('sale_price_revision_requests_amounts_valid', sql`
    typeof(${table.sellingPriceMinor}) = 'integer' AND ${table.sellingPriceMinor} BETWEEN 1 AND 9007199254740991
    AND typeof(${table.downPaymentMinor}) = 'integer' AND ${table.downPaymentMinor} BETWEEN 1 AND ${table.sellingPriceMinor}
  `),
  check('sale_price_revision_requests_source_valid', sql`${table.finalSettlementSource} IN ('customer', 'finance_company', 'both')`),
  check('sale_price_revision_requests_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
])
