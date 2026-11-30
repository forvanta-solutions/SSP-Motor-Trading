import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { saleHandovers } from './sale-handovers'
import { users } from './users'

export const saleHandoverSubmissions = sqliteTable('sale_handover_submissions', {
  handoverId: text('handover_id').primaryKey().notNull().references(() => saleHandovers.id),
  handoverVersion: integer('handover_version').notNull(),
  submittedBy: text('submitted_by').notNull().references(() => users.id),
  submittedAt: integer('submitted_at').notNull(),
})
