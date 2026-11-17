import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { sales } from './sales'
import { users } from './users'

export const saleInvoices = sqliteTable('sale_invoices', {
  id: text('id').primaryKey().notNull(),
  saleId: text('sale_id').notNull().references(() => sales.id),
  reference: text('reference').notNull(),
}, table => [
  uniqueIndex('sale_invoices_sale_unique').on(table.saleId),
  uniqueIndex('sale_invoices_reference_unique').on(table.reference),
])

export const saleInvoiceVersions = sqliteTable('sale_invoice_versions', {
  id: text('id').primaryKey().notNull(),
  invoiceId: text('invoice_id').notNull().references(() => saleInvoices.id),
  version: integer('version').notNull(),
  issuedAt: integer('issued_at').notNull(),
  issuedBy: text('issued_by').notNull().references(() => users.id),
  saleReference: text('sale_reference').notNull(),
  customerName: text('customer_name').notNull(),
  customerAddress: text('customer_address').notNull(),
  vehicleMake: text('vehicle_make').notNull(),
  vehicleModel: text('vehicle_model').notNull(),
  vehicleChassis: text('vehicle_chassis').notNull(),
  vehicleRegistration: text('vehicle_registration'),
  sellingPriceMinor: integer('selling_price_minor').notNull(),
  revisionReason: text('revision_reason'),
}, table => [
  uniqueIndex('sale_invoice_versions_invoice_version_unique').on(table.invoiceId, table.version),
  check('sale_invoice_versions_price_valid', sql`
    typeof(${table.sellingPriceMinor}) = 'integer' AND ${table.sellingPriceMinor} BETWEEN 1 AND 9007199254740991
  `),
  check('sale_invoice_versions_revision_valid', sql`
    typeof(${table.version}) = 'integer' AND (
      (${table.version} = 1 AND ${table.revisionReason} IS NULL)
      OR (${table.version} > 1 AND COALESCE(length(trim(${table.revisionReason})), 0) > 0)
    )
  `),
])
