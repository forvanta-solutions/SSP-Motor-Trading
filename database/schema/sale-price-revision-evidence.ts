import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { salePriceRevisionRequests } from './sale-price-revision-requests'
import { users } from './users'

export const salePriceRevisionEvidence = sqliteTable('sale_price_revision_evidence', {
  id: text('id').primaryKey().notNull(),
  requestId: text('request_id').notNull().references(() => salePriceRevisionRequests.id),
  objectKey: text('object_key').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  submittedBy: text('submitted_by').notNull().references(() => users.id),
  submittedAt: integer('submitted_at').notNull(),
}, table => [
  index('sale_price_revision_evidence_request_idx').on(table.requestId),
  uniqueIndex('sale_price_revision_evidence_object_unique').on(table.objectKey),
  check('sale_price_revision_evidence_size_valid', sql`typeof(${table.sizeBytes}) = 'integer' AND ${table.sizeBytes} BETWEEN 1 AND 5000000`),
])
