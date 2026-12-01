import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { commissionPayoutApprovals } from './commission-payout-approvals'
import { users } from './users'

export const commissionPayouts = sqliteTable('commission_payouts', {
  id: text('id').primaryKey().notNull(),
  reference: text('reference').notNull(),
  saleId: text('sale_id').notNull().references(() => commissionPayoutApprovals.saleId),
  amountMinor: integer('amount_minor').notNull(),
  method: text('method', { enum: ['cash', 'bank_transfer', 'cheque'] }).notNull(),
  paidAt: integer('paid_at').notNull(),
  transactionReference: text('transaction_reference'),
  evidenceObjectKey: text('evidence_object_key').notNull(),
  status: text('status', { enum: ['pending', 'verified', 'rejected'] }).notNull().default('pending'),
  recordedBy: text('recorded_by').notNull().references(() => users.id),
  recordedAt: integer('recorded_at').notNull(),
}, table => [
  uniqueIndex('commission_payouts_reference_unique').on(table.reference),
  uniqueIndex('commission_payouts_active_sale_unique').on(table.saleId)
    .where(sql`${table.status} IN ('pending', 'verified')`),
  index('commission_payouts_sale_time_idx').on(table.saleId, table.recordedAt),
  check('commission_payouts_status_valid', sql`${table.status} IN ('pending', 'verified', 'rejected')`),
  check('commission_payouts_method_valid', sql`${table.method} IN ('cash', 'bank_transfer', 'cheque')`),
  check('commission_payouts_amount_positive', sql`${table.amountMinor} > 0`),
])
