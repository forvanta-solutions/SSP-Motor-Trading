import { sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const branches = sqliteTable('branches', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull(),
})
