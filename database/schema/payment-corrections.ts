import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { importPayments } from './import-payments'
import { salePayments } from './sale-payments'
import { users } from './users'

export const paymentCorrections = sqliteTable('payment_corrections', {
  id: text('id').primaryKey().notNull(),
  salePaymentId: text('sale_payment_id').references(() => salePayments.id),
  importPaymentId: text('import_payment_id').references(() => importPayments.id),
  kind: text('kind', { enum: ['description', 'amount', 'reversal'] }).notNull(),
  amountDeltaMinor: integer('amount_delta_minor').notNull(),
  correctedDescription: text('corrected_description'),
  reason: text('reason').notNull(),
  evidenceObjectKey: text('evidence_object_key').notNull(),
  authorizedBy: text('authorized_by').notNull().references(() => users.id),
  authorizedAt: integer('authorized_at').notNull(),
}, table => [
  index('payment_corrections_sale_payment_idx').on(table.salePaymentId),
  index('payment_corrections_import_payment_idx').on(table.importPaymentId),
  uniqueIndex('payment_corrections_evidence_unique').on(table.evidenceObjectKey),
  check('payment_corrections_one_original_payment', sql`(${table.salePaymentId} IS NULL) <> (${table.importPaymentId} IS NULL)`),
  check('payment_corrections_effect_valid', sql`
    typeof(${table.amountDeltaMinor}) = 'integer' AND ${table.amountDeltaMinor} BETWEEN -9007199254740991 AND 9007199254740991
    AND (
      (${table.kind} = 'description' AND ${table.amountDeltaMinor} = 0
        AND COALESCE(length(trim(${table.correctedDescription})), 0) > 0)
      OR (${table.kind} = 'amount' AND ${table.amountDeltaMinor} <> 0)
      OR (${table.kind} = 'reversal' AND ${table.amountDeltaMinor} < 0)
    )
  `),
  check('payment_corrections_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
  check('payment_corrections_evidence_valid', sql`length(trim(${table.evidenceObjectKey})) > 0`),
])
