import { sql } from 'drizzle-orm'
import { check, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const businessReferenceCounters = sqliteTable('business_reference_counters', {
  prefix: text('prefix').notNull(),
  // Year zero identifies the continuous customer counter.
  year: integer('year').notNull(),
  lastIssued: integer('last_issued').notNull(),
}, table => [
  primaryKey({ columns: [table.prefix, table.year] }),
  check('business_reference_counters_scope', sql`
    typeof(${table.year}) = 'integer' AND (
      (${table.prefix} = 'CUS' AND ${table.year} = 0)
      OR (${table.prefix} IN ('VEH', 'RES', 'IMP', 'QUO', 'SAL', 'INV', 'PAY', 'REF', 'COM', 'ENQ')
        AND ${table.year} BETWEEN 1000 AND 9999)
    )
  `),
  check('business_reference_counters_sequence', sql`
    typeof(${table.lastIssued}) = 'integer' AND ${table.lastIssued} BETWEEN 1 AND 999999
  `),
])
