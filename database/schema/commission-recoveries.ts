import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { commissionPayouts } from './commission-payouts'
import { users } from './users'

export const commissionRecoveries = sqliteTable('commission_recoveries', {
  id: text('id').primaryKey().notNull(),
  payoutId: text('payout_id').notNull().references(() => commissionPayouts.id),
  amountMinor: integer('amount_minor').notNull(),
  reason: text('reason').notNull(),
  evidenceObjectKey: text('evidence_object_key').notNull(),
  authorizedBy: text('authorized_by').notNull().references(() => users.id),
  authorizedAt: integer('authorized_at').notNull(),
}, table => [
  index('commission_recoveries_payout_time_idx').on(table.payoutId, table.authorizedAt),
  check('commission_recoveries_amount_positive', sql`${table.amountMinor} > 0`),
  check('commission_recoveries_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
])
