import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { users } from './users'
import { vehicleApprovedPrices } from './vehicle-approved-prices'
import { vehicles } from './vehicles'

export const vehiclePriceProposals = sqliteTable('vehicle_price_proposals', {
  id: text('id').primaryKey().notNull(),
  vehicleId: text('vehicle_id').notNull().references(() => vehicles.id),
  vehicleVersion: integer('vehicle_version').notNull(),
  amountMinor: integer('amount_minor').notNull(),
  proposedBy: text('proposed_by').notNull().references(() => users.id),
  proposedAt: integer('proposed_at').notNull(),
  reason: text('reason').notNull(),
  status: text('status', { enum: ['pending', 'approved', 'rejected'] }).notNull().default('pending'),
  decidedBy: text('decided_by').references(() => users.id),
  decidedAt: integer('decided_at'),
  decisionReason: text('decision_reason'),
  approvedPriceId: text('approved_price_id').references(() => vehicleApprovedPrices.id),
}, table => [
  index('vehicle_price_proposals_vehicle_time_idx').on(table.vehicleId, table.proposedAt),
  uniqueIndex('vehicle_price_proposals_approved_price_unique').on(table.approvedPriceId),
  check('vehicle_price_proposals_valid_version', sql`
    typeof(${table.vehicleVersion}) = 'integer' AND ${table.vehicleVersion} BETWEEN 1 AND 9007199254740990
  `),
  check('vehicle_price_proposals_valid_amount', sql`
    typeof(${table.amountMinor}) = 'integer' AND ${table.amountMinor} BETWEEN 1 AND 9007199254740991
  `),
  check('vehicle_price_proposals_reason_required', sql`length(trim(${table.reason})) > 0`),
  check('vehicle_price_proposals_decision_complete', sql`
    (
      ${table.status} = 'pending'
      AND ${table.decidedBy} IS NULL AND ${table.decidedAt} IS NULL
      AND ${table.decisionReason} IS NULL AND ${table.approvedPriceId} IS NULL
    ) OR (
      ${table.status} IN ('approved', 'rejected')
      AND ${table.decidedBy} IS NOT NULL AND ${table.decidedAt} IS NOT NULL
      AND ${table.decisionReason} IS NOT NULL AND length(trim(${table.decisionReason})) > 0
      AND (${table.status} = 'approved') = (${table.approvedPriceId} IS NOT NULL)
    )
  `),
])
