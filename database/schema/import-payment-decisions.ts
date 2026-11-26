import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { importPayments } from './import-payments'
import { users } from './users'

export const importPaymentDecisions = sqliteTable('import_payment_decisions', {
  id: text('id').primaryKey().notNull(),
  paymentId: text('payment_id').notNull().references(() => importPayments.id),
  decision: text('decision', { enum: ['verify', 'reject'] }).notNull(),
  reason: text('reason').notNull(),
  receiptReference: text('receipt_reference'),
  chequeClearedAt: integer('cheque_cleared_at'),
  decidedBy: text('decided_by').notNull().references(() => users.id),
  decidedAt: integer('decided_at').notNull(),
}, table => [
  uniqueIndex('import_payment_decisions_payment_unique').on(table.paymentId),
  uniqueIndex('import_payment_decisions_receipt_unique').on(table.receiptReference),
  check('import_payment_decisions_reason_present', sql`length(trim(${table.reason})) > 0`),
  check('import_payment_decisions_receipt_valid', sql`
    (${table.decision} = 'verify' AND ${table.receiptReference} IS NOT NULL)
    OR (${table.decision} = 'reject' AND ${table.receiptReference} IS NULL)
  `),
])
