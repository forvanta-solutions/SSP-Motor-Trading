import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './users'

export const websiteContentRevisions = sqliteTable('website_content_revisions', {
  id: text('id').primaryKey().notNull(),
  pageKey: text('page_key').notNull(),
  sectionKey: text('section_key').notNull(),
  version: integer('version').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
}, table => [
  uniqueIndex('website_content_revisions_section_version_unique').on(table.pageKey, table.sectionKey, table.version),
  index('website_content_revisions_section_time_idx').on(table.pageKey, table.sectionKey, table.createdAt),
  check('website_content_revisions_version_positive', sql`${table.version} > 0`),
  check('website_content_revisions_title_valid', sql`length(trim(${table.title})) BETWEEN 1 AND 160`),
  check('website_content_revisions_body_valid', sql`length(trim(${table.body})) BETWEEN 1 AND 500`),
])
