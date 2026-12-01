import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { commissionPayouts } from './commission-payouts'
import { users } from './users'

export const commissionPayoutDecisions = sqliteTable('commission_payout_decisions', {
  id: text('id').primaryKey().notNull(),
  payoutId: text('payout_id').notNull().references(() => commissionPayouts.id),
  decision: text('decision', { enum: ['verify', 'reject'] }).notNull(),
  reason: text('reason').notNull(),
  decidedBy: text('decided_by').notNull().references(() => users.id),
  decidedAt: integer('decided_at').notNull(),
}, table => [
  uniqueIndex('commission_payout_decisions_payout_unique').on(table.payoutId),
  check('commission_payout_decisions_valid', sql`${table.decision} IN ('verify', 'reject')`),
  check('commission_payout_decisions_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
])
