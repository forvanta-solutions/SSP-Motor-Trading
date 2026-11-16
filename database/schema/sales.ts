import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { customers } from './customers'
import { customerImportFinalPrices } from './customer-import-final-prices'
import { reservations } from './reservations'
import { users } from './users'
import { vehicleApprovedPrices } from './vehicle-approved-prices'
import { vehicleImports } from './vehicle-imports'
import { vehicles } from './vehicles'

export const sales = sqliteTable('sales', {
  id: text('id').primaryKey().notNull(),
  reference: text('reference').notNull(),
  customerId: text('customer_id').notNull().references(() => customers.id),
  vehicleId: text('vehicle_id').notNull().references(() => vehicles.id),
  reservationId: text('reservation_id').references(() => reservations.id),
  importId: text('import_id').references(() => vehicleImports.id),
  representativeId: text('representative_id').references(() => users.id),
  approvedVehiclePriceId: text('approved_vehicle_price_id').references(() => vehicleApprovedPrices.id),
  approvedImportPriceId: text('approved_import_price_id').references(() => customerImportFinalPrices.id),
  sellingPriceMinor: integer('selling_price_minor').notNull(),
  downPaymentMinor: integer('down_payment_minor').notNull(),
  advanceMinor: integer('advance_minor'),
  finalSettlementSource: text('final_settlement_source', { enum: ['customer', 'finance_company', 'both'] }).notNull(),
  status: text('status', { enum: ['draft', 'expired', 'cancelled'] }).notNull().default('draft'),
  version: integer('version').notNull().default(1),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdByRole: text('created_by_role', { enum: ['ceo', 'manager'] }).notNull(),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at'),
}, table => [
  uniqueIndex('sales_reference_unique').on(table.reference),
  uniqueIndex('sales_reservation_unique').on(table.reservationId),
  uniqueIndex('sales_active_import_unique').on(table.importId).where(sql`${table.status} = 'draft'`),
  index('sales_status_expiry_idx').on(table.status, table.expiresAt),
  check('sales_status_valid', sql`${table.status} IN ('draft', 'expired', 'cancelled')`),
  check('sales_creator_role_valid', sql`${table.createdByRole} IN ('ceo', 'manager')`),
  check('sales_source_valid', sql`${table.finalSettlementSource} IN ('customer', 'finance_company', 'both')`),
  check('sales_amounts_valid', sql`
    typeof(${table.sellingPriceMinor}) = 'integer' AND ${table.sellingPriceMinor} BETWEEN 1 AND 9007199254740991
    AND typeof(${table.downPaymentMinor}) = 'integer'
    AND ${table.downPaymentMinor} BETWEEN 1 AND ${table.sellingPriceMinor} - COALESCE(${table.advanceMinor}, 0)
  `),
  check('sales_origin_valid', sql`
    (${table.importId} IS NULL AND ${table.approvedVehiclePriceId} IS NOT NULL AND ${table.approvedImportPriceId} IS NULL
      AND ${table.advanceMinor} IS NULL AND typeof(${table.expiresAt}) = 'integer' AND ${table.expiresAt} > ${table.createdAt})
    OR (${table.importId} IS NOT NULL AND ${table.reservationId} IS NULL AND ${table.approvedVehiclePriceId} IS NULL
      AND ${table.approvedImportPriceId} IS NOT NULL AND ${table.expiresAt} IS NULL
      AND typeof(${table.advanceMinor}) = 'integer' AND ${table.advanceMinor} > 0)
  `),
])
