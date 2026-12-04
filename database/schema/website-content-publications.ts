import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { users } from './users'
import { websiteContentRevisions } from './website-content-revisions'

export const websiteContentPublications = sqliteTable('website_content_publications', {
  id: text('id').primaryKey().notNull(),
  revisionId: text('revision_id').notNull().references(() => websiteContentRevisions.id),
  publishedBy: text('published_by').notNull().references(() => users.id),
  publishedAt: integer('published_at').notNull(),
}, table => [
  index('website_content_publications_time_idx').on(table.publishedAt),
])
