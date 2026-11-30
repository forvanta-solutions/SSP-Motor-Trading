import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { saleHandovers } from './sale-handovers'
import { users } from './users'

export const saleHandoverFinalizationApprovals = sqliteTable('sale_handover_finalization_approvals', {
  id: text('id').primaryKey().notNull(),
  handoverId: text('handover_id').notNull().references(() => saleHandovers.id),
  handoverVersion: integer('handover_version').notNull(),
  managerId: text('manager_id').notNull().references(() => users.id),
  approvedBy: text('approved_by').notNull().references(() => users.id),
  approvedAt: integer('approved_at').notNull(),
}, table => [
  uniqueIndex('sale_handover_finalization_approvals_version_manager_unique')
    .on(table.handoverId, table.handoverVersion, table.managerId),
])
