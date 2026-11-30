import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { saleHandovers } from './sale-handovers'
import { users } from './users'

export const saleHandoverCompletions = sqliteTable('sale_handover_completions', {
  handoverId: text('handover_id').primaryKey().notNull().references(() => saleHandovers.id),
  handoverVersion: integer('handover_version').notNull(),
  reference: text('reference').notNull(),
  finalizedBy: text('finalized_by').notNull().references(() => users.id),
  finalizedAt: integer('finalized_at').notNull(),
}, table => [uniqueIndex('sale_handover_completions_reference_unique').on(table.reference)])
