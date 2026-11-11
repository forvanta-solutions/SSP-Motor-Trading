import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { quotationRevisions } from './quotation-revisions'
import { users } from './users'

export const quotationDecisions = sqliteTable('quotation_decisions', {
  id: text('id').primaryKey().notNull(),
  revisionId: text('revision_id').notNull().references(() => quotationRevisions.id),
  decision: text('decision', { enum: ['approve', 'reject'] }).notNull(),
  reason: text('reason').notNull(),
  decidedBy: text('decided_by').notNull().references(() => users.id),
  decidedAt: integer('decided_at').notNull(),
}, table => [
  uniqueIndex('quotation_decisions_revision_unique').on(table.revisionId),
  check('quotation_decisions_value_valid', sql`${table.decision} IN ('approve', 'reject')`),
  check('quotation_decisions_reason_required', sql`length(trim(${table.reason})) > 0`),
])
