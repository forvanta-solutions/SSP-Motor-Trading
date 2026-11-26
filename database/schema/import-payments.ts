import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { customerImportTerms } from './customer-import-terms'
import { users } from './users'

export const importPayments = sqliteTable('import_payments', {
  id: text('id').primaryKey().notNull(),
  reference: text('reference').notNull(),
  importId: text('import_id').notNull().references(() => customerImportTerms.importId),
  stage: text('stage', { enum: ['advance', 'down_payment'] }).notNull(),
  payer: text('payer', { enum: ['customer'] }).notNull(),
  method: text('method', { enum: ['cash', 'bank_transfer', 'cheque'] }).notNull(),
  evidenceObjectKey: text('evidence_object_key'),
  status: text('status', { enum: ['pending', 'verified', 'rejected'] }).notNull().default('pending'),
  amountMinor: integer('amount_minor').notNull(),
  paidAt: integer('paid_at').notNull(),
  backdateReason: text('backdate_reason'),
  transactionReference: text('transaction_reference'),
  notes: text('notes'),
  recordedBy: text('recorded_by').notNull().references(() => users.id),
  recordedAt: integer('recorded_at').notNull(),
}, table => [
  uniqueIndex('import_payments_reference_unique').on(table.reference),
  index('import_payments_stage_status_idx').on(table.importId, table.stage, table.status),
  check('import_payments_stage_valid', sql`${table.stage} IN ('advance', 'down_payment')`),
  check('import_payments_payer_valid', sql`${table.payer} = 'customer'`),
  check('import_payments_method_valid', sql`
    ${table.method} = 'cash' OR (
      ${table.method} IN ('bank_transfer', 'cheque') AND COALESCE(length(trim(${table.evidenceObjectKey})), 0) > 0
    )
  `),
  check('import_payments_status_valid', sql`${table.status} IN ('pending', 'verified', 'rejected')`),
  check('import_payments_amount_valid', sql`
    typeof(${table.amountMinor}) = 'integer' AND ${table.amountMinor} BETWEEN 1 AND 9007199254740991
  `),
])
