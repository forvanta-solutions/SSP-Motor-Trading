import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { commissionRecoveries } from './commission-recoveries'
import { users } from './users'

export const commissionRecoveryRepayments = sqliteTable('commission_recovery_repayments', {
  id: text('id').primaryKey().notNull(),
  recoveryId: text('recovery_id').notNull().references(() => commissionRecoveries.id),
  amountMinor: integer('amount_minor').notNull(),
  method: text('method', { enum: ['cash', 'bank_transfer', 'cheque'] }).notNull(),
  receivedAt: integer('received_at').notNull(),
  chequeClearedAt: integer('cheque_cleared_at'),
  transactionReference: text('transaction_reference'),
  evidenceObjectKey: text('evidence_object_key').notNull(),
  status: text('status', { enum: ['pending', 'verified', 'rejected'] }).notNull().default('pending'),
  recordedBy: text('recorded_by').notNull().references(() => users.id),
  recordedAt: integer('recorded_at').notNull(),
}, table => [
  index('commission_recovery_repayments_recovery_time_idx').on(table.recoveryId, table.recordedAt),
  check('commission_recovery_repayments_amount_positive', sql`${table.amountMinor} > 0`),
  check('commission_recovery_repayments_method_valid', sql`${table.method} IN ('cash', 'bank_transfer', 'cheque')`),
  check('commission_recovery_repayments_status_valid', sql`${table.status} IN ('pending', 'verified', 'rejected')`),
])
