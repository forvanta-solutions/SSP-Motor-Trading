import { index, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { businessAuditEvents } from './business-audit-events'
import { importPayments } from './import-payments'
import { sales } from './sales'

export const saleImportPaymentTransfers = sqliteTable('sale_import_payment_transfers', {
  paymentId: text('payment_id').primaryKey().notNull().references(() => importPayments.id),
  saleId: text('sale_id').notNull().references(() => sales.id),
  approvalEventId: text('approval_event_id').notNull().references(() => businessAuditEvents.id),
}, table => [
  index('sale_import_payment_transfers_sale_idx').on(table.saleId),
])
