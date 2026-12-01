import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { commissionPolicies } from './commission-policies'
import { sales } from './sales'
import { users } from './users'

export const commissionPayoutApprovals = sqliteTable('commission_payout_approvals', {
  saleId: text('sale_id').primaryKey().notNull().references(() => sales.id),
  representativeId: text('representative_id').notNull().references(() => users.id),
  policyId: text('policy_id').notNull().references(() => commissionPolicies.id),
  sellingPriceMinor: integer('selling_price_minor').notNull(),
  approvedAmountMinor: integer('approved_amount_minor').notNull(),
  approvedBy: text('approved_by').notNull().references(() => users.id),
  approvedAt: integer('approved_at').notNull(),
}, table => [
  check('commission_payout_approvals_amount_valid', sql`${table.approvedAmountMinor} >= 0
    AND ${table.approvedAmountMinor} <= ${table.sellingPriceMinor}`),
])
