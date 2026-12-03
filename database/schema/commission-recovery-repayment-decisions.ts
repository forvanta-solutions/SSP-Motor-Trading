import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { commissionRecoveryRepayments } from './commission-recovery-repayments'
import { users } from './users'

export const commissionRecoveryRepaymentDecisions = sqliteTable('commission_recovery_repayment_decisions', {
  id: text('id').primaryKey().notNull(),
  repaymentId: text('repayment_id').notNull().references(() => commissionRecoveryRepayments.id),
  decision: text('decision', { enum: ['verify', 'reject'] }).notNull(),
  reason: text('reason').notNull(),
  decidedBy: text('decided_by').notNull().references(() => users.id),
  decidedAt: integer('decided_at').notNull(),
}, table => [
  uniqueIndex('commission_recovery_repayment_decisions_unique').on(table.repaymentId),
  check('commission_recovery_repayment_decisions_valid', sql`${table.decision} IN ('verify', 'reject')`),
  check('commission_recovery_repayment_decisions_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
])
