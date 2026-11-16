import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { sales } from './sales'
import { users } from './users'

export const saleDraftDecisions = sqliteTable('sale_draft_decisions', {
  id: text('id').primaryKey().notNull(),
  saleId: text('sale_id').notNull().references(() => sales.id),
  saleVersion: integer('sale_version').notNull(),
  kind: text('kind', { enum: ['manager_draft', 'negotiated_price'] }).notNull(),
  decision: text('decision', { enum: ['approve', 'reject'] }).notNull(),
  reason: text('reason').notNull(),
  decidedBy: text('decided_by').notNull().references(() => users.id),
  decidedAt: integer('decided_at').notNull(),
}, table => [
  uniqueIndex('sale_draft_decisions_version_kind_unique').on(table.saleId, table.saleVersion, table.kind),
  check('sale_draft_decisions_version_valid', sql`typeof(${table.saleVersion}) = 'integer' AND ${table.saleVersion} >= 1`),
  check('sale_draft_decisions_kind_valid', sql`${table.kind} IN ('manager_draft', 'negotiated_price')`),
  check('sale_draft_decisions_value_valid', sql`${table.decision} IN ('approve', 'reject')`),
  check('sale_draft_decisions_reason_required', sql`length(trim(${table.reason})) > 0`),
])
