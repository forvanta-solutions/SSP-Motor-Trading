import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import type { HandoverChecklist } from '../../shared/validation/handover'
import { branches } from './branches'
import { saleConfirmations } from './sale-confirmations'
import { users } from './users'

export const saleHandovers = sqliteTable('sale_handovers', {
  id: text('id').primaryKey().notNull(),
  saleId: text('sale_id').notNull().references(() => saleConfirmations.saleId),
  branchId: text('branch_id').notNull().references(() => branches.id),
  version: integer('version').notNull(),
  collectorName: text('collector_name').notNull(),
  collectorId: text('collector_id').notNull(),
  collectorPhone: text('collector_phone').notNull(),
  collectorRelationship: text('collector_relationship').notNull(),
  mileage: integer('mileage').notNull(),
  deliveredAt: integer('delivered_at'),
  checklist: text('checklist', { mode: 'json' }).$type<HandoverChecklist>().notNull(),
  savedBy: text('saved_by').notNull().references(() => users.id),
  savedAt: integer('saved_at').notNull(),
}, table => [
  uniqueIndex('sale_handovers_sale_unique').on(table.saleId),
  check('sale_handovers_version_valid', sql`typeof(${table.version}) = 'integer' AND ${table.version} > 0`),
  check('sale_handovers_mileage_valid', sql`typeof(${table.mileage}) = 'integer' AND ${table.mileage} >= 0`),
])
