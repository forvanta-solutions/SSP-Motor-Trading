import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { legalContentRevisions } from './legal-content-revisions'
import { users } from './users'

export const legalContentPublications = sqliteTable('legal_content_publications', {
  id: text('id').primaryKey().notNull(),
  revisionId: text('revision_id').notNull().references(() => legalContentRevisions.id),
  publishedBy: text('published_by').notNull().references(() => users.id),
  publishedAt: integer('published_at').notNull(),
})
