import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { quotationRevisions } from './quotation-revisions'
import { users } from './users'

export const quotationDocumentSnapshots = sqliteTable('quotation_document_snapshots', {
  id: text('id').primaryKey().notNull(),
  revisionId: text('revision_id').notNull().references(() => quotationRevisions.id),
  payload: text('payload').notNull(),
  capturedBy: text('captured_by').notNull().references(() => users.id),
  capturedAt: integer('captured_at').notNull(),
}, table => [
  uniqueIndex('quotation_document_snapshots_revision_unique').on(table.revisionId),
  check('quotation_document_snapshots_payload_valid', sql`json_valid(${table.payload}) = 1`),
])
