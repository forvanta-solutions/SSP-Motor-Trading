import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { sales } from './sales'
import { users } from './users'

export const saleConfirmations = sqliteTable('sale_confirmations', {
  saleId: text('sale_id').primaryKey().notNull().references(() => sales.id),
  confirmedBy: text('confirmed_by').notNull().references(() => users.id),
  confirmedAt: integer('confirmed_at').notNull(),
})
