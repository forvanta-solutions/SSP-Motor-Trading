import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { importPayments } from './import-payments'
import { salePayments } from './sale-payments'
import { users } from './users'

export const paymentRefunds = sqliteTable('payment_refunds', {
  id: text('id').primaryKey().notNull(),
  reference: text('reference').notNull(),
  salePaymentId: text('sale_payment_id').references(() => salePayments.id),
  importPaymentId: text('import_payment_id').references(() => importPayments.id),
  amountMinor: integer('amount_minor').notNull(),
  reason: text('reason').notNull(),
  authorizedBy: text('authorized_by').notNull().references(() => users.id),
  authorizedAt: integer('authorized_at').notNull(),
}, table => [
  uniqueIndex('payment_refunds_reference_unique').on(table.reference),
  index('payment_refunds_sale_payment_idx').on(table.salePaymentId),
  index('payment_refunds_import_payment_idx').on(table.importPaymentId),
  check('payment_refunds_one_original_payment', sql`(${table.salePaymentId} IS NULL) <> (${table.importPaymentId} IS NULL)`),
  check('payment_refunds_amount_valid', sql`typeof(${table.amountMinor}) = 'integer' AND ${table.amountMinor} BETWEEN 1 AND 9007199254740991`),
  check('payment_refunds_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
])

export const paymentRefundExecutions = sqliteTable('payment_refund_executions', {
  refundId: text('refund_id').primaryKey().notNull().references(() => paymentRefunds.id),
  method: text('method', { enum: ['cash', 'bank_transfer', 'cheque'] }).notNull(),
  executedAt: integer('executed_at').notNull(),
  evidenceObjectKey: text('evidence_object_key').notNull(),
  transactionReference: text('transaction_reference'),
  recordedBy: text('recorded_by').notNull().references(() => users.id),
  recordedAt: integer('recorded_at').notNull(),
}, table => [
  uniqueIndex('payment_refund_executions_evidence_unique').on(table.evidenceObjectKey),
  check('payment_refund_executions_method_valid', sql`${table.method} IN ('cash', 'bank_transfer', 'cheque')`),
  check('payment_refund_executions_date_valid', sql`typeof(${table.executedAt}) = 'integer' AND ${table.executedAt} BETWEEN 1 AND ${table.recordedAt}`),
  check('payment_refund_executions_evidence_valid', sql`length(trim(${table.evidenceObjectKey})) > 0`),
])

export const paymentRefundDecisions = sqliteTable('payment_refund_decisions', {
  refundId: text('refund_id').primaryKey().notNull().references(() => paymentRefunds.id),
  decision: text('decision', { enum: ['cancel', 'verify', 'reject'] }).notNull(),
  reason: text('reason').notNull(),
  decidedBy: text('decided_by').notNull().references(() => users.id),
  decidedAt: integer('decided_at').notNull(),
}, table => [
  check('payment_refund_decisions_value_valid', sql`${table.decision} IN ('cancel', 'verify', 'reject')`),
  check('payment_refund_decisions_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
])
