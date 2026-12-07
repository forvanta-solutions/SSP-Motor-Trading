import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './users'

export const legalContentRevisions = sqliteTable('legal_content_revisions', {
  id: text('id').primaryKey().notNull(),
  kind: text('kind', { enum: ['privacy', 'terms'] }).notNull(),
  version: integer('version').notNull(),
  body: text('body').notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
}, table => [
  uniqueIndex('legal_content_revisions_kind_version_unique').on(table.kind, table.version),
  check('legal_content_revisions_kind_valid', sql`${table.kind} IN ('privacy', 'terms')`),
  check('legal_content_revisions_version_valid', sql`${table.version} >= 1`),
  check('legal_content_revisions_body_valid', sql`length(trim(${table.body})) BETWEEN 1 AND 50000`),
])
