import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { salePriceRevisionRequests } from './sale-price-revision-requests'
import { users } from './users'

export const salePriceRevisionDecisions = sqliteTable('sale_price_revision_decisions', {
  id: text('id').primaryKey().notNull(),
  requestId: text('request_id').notNull().references(() => salePriceRevisionRequests.id),
  decision: text('decision', { enum: ['approve', 'reject'] }).notNull(),
  reason: text('reason').notNull(),
  decidedBy: text('decided_by').notNull().references(() => users.id),
  decidedAt: integer('decided_at').notNull(),
}, table => [
  uniqueIndex('sale_price_revision_decisions_request_unique').on(table.requestId),
  check('sale_price_revision_decisions_value_valid', sql`${table.decision} IN ('approve', 'reject')`),
  check('sale_price_revision_decisions_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
])
