import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { sales } from './sales'
import { users } from './users'

export const inactiveCommissionEntitlements = sqliteTable('inactive_commission_entitlements', {
  saleId: text('sale_id').primaryKey().notNull().references(() => sales.id),
  representativeId: text('representative_id').notNull().references(() => users.id),
  decision: text('decision', { enum: ['preserve', 'reject'] }).notNull(),
  reason: text('reason').notNull(),
  decidedBy: text('decided_by').notNull().references(() => users.id),
  decidedAt: integer('decided_at').notNull(),
}, table => [
  check('inactive_commission_entitlements_decision_valid', sql`${table.decision} IN ('preserve', 'reject')`),
  check('inactive_commission_entitlements_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
])
