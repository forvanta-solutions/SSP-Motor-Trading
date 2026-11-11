import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { customers } from './customers'
import { users } from './users'

export const quotations = sqliteTable('quotations', {
  id: text('id').primaryKey().notNull(),
  reference: text('reference').notNull(),
  customerId: text('customer_id').notNull().references(() => customers.id),
  type: text('type', { enum: ['local', 'import'] }).notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
}, table => [
  uniqueIndex('quotations_reference_unique').on(table.reference),
  index('quotations_customer_idx').on(table.customerId),
  check('quotations_type_valid', sql`${table.type} IN ('local', 'import')`),
])
