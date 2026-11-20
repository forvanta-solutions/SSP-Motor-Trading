import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { salePayments } from './sale-payments'
import { users } from './users'

export const salePaymentDecisions = sqliteTable('sale_payment_decisions', {
  id: text('id').primaryKey().notNull(),
  paymentId: text('payment_id').notNull().references(() => salePayments.id),
  decision: text('decision', { enum: ['verify', 'reject'] }).notNull(),
  reason: text('reason').notNull(),
  receiptReference: text('receipt_reference'),
  chequeClearedAt: integer('cheque_cleared_at'),
  decidedBy: text('decided_by').notNull().references(() => users.id),
  decidedAt: integer('decided_at').notNull(),
}, table => [
  uniqueIndex('sale_payment_decisions_payment_unique').on(table.paymentId),
  uniqueIndex('sale_payment_decisions_receipt_unique').on(table.receiptReference),
  check('sale_payment_decisions_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
  check('sale_payment_decisions_receipt_valid', sql`
    (${table.decision} = 'verify' AND ${table.receiptReference} IS NOT NULL)
    OR (${table.decision} = 'reject' AND ${table.receiptReference} IS NULL AND ${table.chequeClearedAt} IS NULL)
  `),
  check('sale_payment_decisions_cheque_date_valid', sql`
    ${table.chequeClearedAt} IS NULL OR (
      typeof(${table.chequeClearedAt}) = 'integer' AND ${table.chequeClearedAt} BETWEEN 1 AND ${table.decidedAt}
    )
  `),
])
