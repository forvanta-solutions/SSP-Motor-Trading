import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const customers = sqliteTable('customers', {
  id: text('id').primaryKey().notNull(),
  reference: text('reference').notNull(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  identityType: text('identity_type', { enum: ['nic', 'passport'] }).notNull(),
  identityNumber: text('identity_number').notNull(),
  address: text('address'),
  version: integer('version').notNull().default(1),
  // UTC milliseconds for the current archive state. Null means active.
  archivedAt: integer('archived_at'),
}, table => [
  uniqueIndex('customers_reference_unique').on(table.reference),
  uniqueIndex('customers_phone_unique').on(table.phone),
  uniqueIndex('customers_email_unique').on(sql`lower(trim(${table.email}))`),
  uniqueIndex('customers_identity_unique').on(table.identityType, sql`upper(trim(${table.identityNumber}))`),
  check('customers_identity_type_valid', sql`${table.identityType} IN ('nic', 'passport')`),
  check('customers_identity_fields_required', sql`
    length(trim(${table.name})) > 0
    AND length(trim(${table.phone})) > 0
    AND length(trim(${table.email})) > 0
    AND length(trim(${table.identityNumber})) > 0
  `),
])
