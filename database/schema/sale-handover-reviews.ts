import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { saleHandovers } from './sale-handovers'
import { users } from './users'

export const saleHandoverReviews = sqliteTable('sale_handover_reviews', {
  id: text('id').primaryKey().notNull(),
  handoverId: text('handover_id').notNull().references(() => saleHandovers.id),
  handoverVersion: integer('handover_version').notNull(),
  decision: text('decision', { enum: ['approve', 'reject'] }).notNull(),
  reason: text('reason').notNull(),
  reviewedBy: text('reviewed_by').notNull().references(() => users.id),
  reviewedAt: integer('reviewed_at').notNull(),
}, table => [
  uniqueIndex('sale_handover_reviews_version_unique').on(table.handoverId, table.handoverVersion),
  check('sale_handover_reviews_decision_valid', sql`${table.decision} IN ('approve', 'reject')`),
  check('sale_handover_reviews_reason_valid', sql`length(${table.reason}) <= 500`),
])
