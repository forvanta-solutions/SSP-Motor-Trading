import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { users } from './users'

export const businessAuditEvents = sqliteTable('business_audit_events', {
  id: text('id').primaryKey().notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  action: text('action').notNull(),
  actorId: text('actor_id').notNull().references(() => users.id),
  occurredAt: integer('occurred_at').notNull(),
  reason: text('reason'),
  previousVersion: integer('previous_version'),
  resultingVersion: integer('resulting_version'),
}, table => [
  check('business_audit_events_action_required', sql`length(trim(${table.action})) > 0`),
  check('business_audit_events_entity_required', sql`
    length(trim(${table.entityType})) > 0 AND length(trim(${table.entityId})) > 0
  `),
  index('business_audit_events_entity_time_idx').on(table.entityType, table.entityId, table.occurredAt),
])
