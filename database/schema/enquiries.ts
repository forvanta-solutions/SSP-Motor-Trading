import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { customers } from './customers'
import { vehicles } from './vehicles'

export const enquiries = sqliteTable('enquiries', {
  id: text('id').primaryKey().notNull(),
  reference: text('reference').notNull(),
  channel: text('channel', { enum: ['walk-in', 'phone', 'website', 'whatsapp'] }).notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  email: text('email'),
  message: text('message').notNull(),
  customerId: text('customer_id').references(() => customers.id),
  vehicleId: text('vehicle_id').references(() => vehicles.id),
  consentAt: integer('consent_at'),
  createdAt: integer('created_at').notNull(),
}, table => [
  uniqueIndex('enquiries_reference_unique').on(table.reference),
  index('enquiries_created_at_idx').on(table.createdAt, table.id),
  index('enquiries_customer_idx').on(table.customerId),
  check('enquiries_channel_valid', sql`${table.channel} IN ('walk-in', 'phone', 'website', 'whatsapp')`),
  check('enquiries_content_required', sql`
    length(trim(${table.name})) > 0 AND length(trim(${table.message})) > 0
  `),
])
