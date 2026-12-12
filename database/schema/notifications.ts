import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './users'

export const notifications = sqliteTable('notifications', {
  id: text('id').primaryKey().notNull(),
  recipientId: text('recipient_id').notNull().references(() => users.id),
  eventType: text('event_type', { enum: ['reservation_expiry_reminder', 'handover_review_requested', 'handover_finalization_approval_needed', 'sale_payment_verification_requested', 'import_payment_verification_requested', 'vehicle_price_approval_needed', 'manager_sale_draft_approval_needed'] }).notNull(),
  eventKey: text('event_key').notNull(),
  recordId: text('record_id').notNull(),
  createdAt: integer('created_at').notNull(),
  readAt: integer('read_at'),
  archivedAt: integer('archived_at'),
}, table => [
  uniqueIndex('notifications_recipient_event_unique').on(table.recipientId, table.eventType, table.eventKey),
  index('notifications_recipient_created_idx').on(table.recipientId, table.createdAt),
  check('notifications_type_valid', sql`${table.eventType} IN ('reservation_expiry_reminder', 'handover_review_requested', 'handover_finalization_approval_needed', 'sale_payment_verification_requested', 'import_payment_verification_requested', 'vehicle_price_approval_needed', 'manager_sale_draft_approval_needed')`),
  check('notifications_dates_valid', sql`(${table.readAt} IS NULL OR ${table.readAt} >= ${table.createdAt}) AND (${table.archivedAt} IS NULL OR ${table.archivedAt} >= ${table.createdAt})`),
])
