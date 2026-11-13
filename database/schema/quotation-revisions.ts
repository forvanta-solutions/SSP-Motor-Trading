import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { quotations } from './quotations'
import { users } from './users'
import { vehicles } from './vehicles'

export const quotationRevisions = sqliteTable('quotation_revisions', {
  id: text('id').primaryKey().notNull(),
  quotationId: text('quotation_id').notNull().references(() => quotations.id),
  revision: integer('revision').notNull(),
  vehicleId: text('vehicle_id').references(() => vehicles.id),
  vehicleRequirements: text('vehicle_requirements'),
  priceBasis: text('price_basis', { enum: ['fixed', 'estimated'] }).notNull(),
  quotedPriceMinor: integer('quoted_price_minor').notNull(),
  advanceMinor: integer('advance_minor').notNull(),
  downPaymentMinor: integer('down_payment_minor').notNull(),
  downPaymentTiming: text('down_payment_timing').notNull(),
  finalSettlementSource: text('final_settlement_source', { enum: ['customer', 'finance_company', 'both'] }).notNull(),
  expiresAt: integer('expires_at').notNull(),
  cancelledAt: integer('cancelled_at'),
  warranty: text('warranty'),
  deliveryEstimate: text('delivery_estimate'),
  terms: text('terms'),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
}, table => [
  uniqueIndex('quotation_revisions_number_unique').on(table.quotationId, table.revision),
  check('quotation_revisions_number_valid', sql`typeof(${table.revision}) = 'integer' AND ${table.revision} >= 1`),
  check('quotation_revisions_variant_valid', sql`
    (${table.vehicleId} IS NOT NULL AND ${table.vehicleRequirements} IS NULL AND ${table.priceBasis} = 'fixed' AND ${table.advanceMinor} = 0)
    OR (${table.vehicleId} IS NULL AND ${table.vehicleRequirements} IS NOT NULL
      AND length(trim(${table.vehicleRequirements})) > 0 AND ${table.priceBasis} IN ('fixed', 'estimated') AND ${table.advanceMinor} > 0)
  `),
  check('quotation_revisions_amounts_valid', sql`
    typeof(${table.quotedPriceMinor}) = 'integer' AND ${table.quotedPriceMinor} BETWEEN 1 AND 9007199254740991
    AND typeof(${table.advanceMinor}) = 'integer' AND ${table.advanceMinor} >= 0
    AND typeof(${table.downPaymentMinor}) = 'integer' AND ${table.downPaymentMinor} > 0
    AND ${table.downPaymentMinor} <= ${table.quotedPriceMinor} - ${table.advanceMinor}
  `),
  check('quotation_revisions_expiry_valid', sql`typeof(${table.expiresAt}) = 'integer' AND ${table.expiresAt} > ${table.createdAt}`),
  check('quotation_revisions_timing_present', sql`length(trim(${table.downPaymentTiming})) > 0`),
  check('quotation_revisions_source_valid', sql`${table.finalSettlementSource} IN ('customer', 'finance_company', 'both')`),
])
