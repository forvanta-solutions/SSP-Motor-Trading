import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { saleConfirmations } from './sale-confirmations'
import { users } from './users'

export const salePayments = sqliteTable('sale_payments', {
  id: text('id').primaryKey().notNull(),
  reference: text('reference').notNull(),
  saleId: text('sale_id').notNull().references(() => saleConfirmations.saleId),
  stage: text('stage', { enum: ['down_payment', 'final_balance'] }).notNull(),
  payer: text('payer', { enum: ['customer', 'finance_company'] }).notNull(),
  payerName: text('payer_name'),
  method: text('method', { enum: ['cash', 'bank_transfer', 'cheque'] }).notNull(),
  status: text('status', { enum: ['pending', 'verified', 'rejected'] }).notNull().default('pending'),
  amountMinor: integer('amount_minor').notNull(),
  paidAt: integer('paid_at').notNull(),
  backdateReason: text('backdate_reason'),
  transactionReference: text('transaction_reference'),
  evidenceObjectKey: text('evidence_object_key'),
  notes: text('notes'),
  recordedBy: text('recorded_by').notNull().references(() => users.id),
  recordedAt: integer('recorded_at').notNull(),
}, table => [
  uniqueIndex('sale_payments_reference_unique').on(table.reference),
  index('sale_payments_sale_stage_status_idx').on(table.saleId, table.stage, table.status),
  check('sale_payments_stage_payer_valid', sql`
    (${table.stage} = 'down_payment' AND ${table.payer} = 'customer')
    OR (${table.stage} = 'final_balance' AND (
      ${table.payer} = 'customer'
      OR (${table.payer} = 'finance_company' AND COALESCE(length(trim(${table.payerName})), 0) > 0)
    ))
  `),
  check('sale_payments_method_evidence_valid', sql`
    ${table.method} = 'cash' OR (
      ${table.method} IN ('bank_transfer', 'cheque') AND COALESCE(length(trim(${table.evidenceObjectKey})), 0) > 0
    )
  `),
  check('sale_payments_status_valid', sql`${table.status} IN ('pending', 'verified', 'rejected')`),
  check('sale_payments_amount_valid', sql`
    typeof(${table.amountMinor}) = 'integer' AND ${table.amountMinor} BETWEEN 1 AND 9007199254740991
  `),
])
