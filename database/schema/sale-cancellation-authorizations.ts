import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { saleConfirmations } from './sale-confirmations'
import { users } from './users'

export const saleCancellationAuthorizations = sqliteTable('sale_cancellation_authorizations', {
  saleId: text('sale_id').primaryKey().notNull().references(() => saleConfirmations.saleId),
  reason: text('reason').notNull(),
  authorizedBy: text('authorized_by').notNull().references(() => users.id),
  authorizedAt: integer('authorized_at').notNull(),
}, table => [
  check('sale_cancellation_authorizations_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
])
