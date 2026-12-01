import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { sales } from './sales'
import { users } from './users'

export const saleRepresentativeAssignments = sqliteTable('sale_representative_assignments', {
  id: text('id').primaryKey().notNull(),
  saleId: text('sale_id').notNull().references(() => sales.id),
  previousRepresentativeId: text('previous_representative_id').references(() => users.id),
  representativeId: text('representative_id').notNull().references(() => users.id),
  reason: text('reason').notNull(),
  assignedBy: text('assigned_by').notNull().references(() => users.id),
  assignedAt: integer('assigned_at').notNull(),
}, table => [
  index('sale_representative_assignments_sale_time_idx').on(table.saleId, table.assignedAt),
  check('sale_representative_assignments_reason_valid', sql`length(trim(${table.reason})) BETWEEN 1 AND 500`),
])
