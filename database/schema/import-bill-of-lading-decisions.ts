import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './users'
import { vehicleImports } from './vehicle-imports'

export const importBillOfLadingDecisions = sqliteTable('import_bill_of_lading_decisions', {
  id: text('id').primaryKey().notNull(),
  importId: text('import_id').notNull().references(() => vehicleImports.id),
  importVersion: integer('import_version').notNull(),
  decision: text('decision', { enum: ['approve', 'reject'] }).notNull(),
  decidedAt: integer('decided_at').notNull(),
  recordedAt: integer('recorded_at').notNull(),
  decidedBy: text('decided_by').notNull().references(() => users.id),
  notes: text('notes'),
}, table => [
  uniqueIndex('import_bill_of_lading_decisions_version_unique').on(table.importId, table.importVersion),
  check('import_bill_of_lading_decisions_value_valid', sql`${table.decision} IN ('approve', 'reject')`),
])
