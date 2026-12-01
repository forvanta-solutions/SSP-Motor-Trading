import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import type { CommissionBracket } from '../../shared/validation/commission-policy'
import { users } from './users'

export const commissionPolicies = sqliteTable('commission_policies', {
  id: text('id').primaryKey().notNull(),
  version: integer('version').notNull(),
  effectiveDate: text('effective_date').notNull(),
  brackets: text('brackets', { mode: 'json' }).$type<CommissionBracket[]>().notNull(),
  createdBy: text('created_by').notNull().references(() => users.id),
  createdAt: integer('created_at').notNull(),
}, table => [
  uniqueIndex('commission_policies_version_unique').on(table.version),
  uniqueIndex('commission_policies_effective_date_unique').on(table.effectiveDate),
  check('commission_policies_version_positive', sql`${table.version} > 0`),
  check('commission_policies_brackets_json', sql`json_valid(${table.brackets})`),
])
