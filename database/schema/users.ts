import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const users = sqliteTable('users', {
  id: text('id').primaryKey().notNull(),
  name: text('name').notNull(),
  username: text('username').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  role: text('role').notNull(),
  passwordHash: text('password_hash'),
  activatedAt: integer('activated_at'),
  disabledAt: integer('disabled_at'),
}, table => [
  check(
    'users_valid_role',
    sql`${table.role} IN ('admin', 'ceo', 'manager', 'staff', 'representative')`,
  ),
  check('users_phone_required', sql`length(trim(${table.phone})) > 0`),
  check('users_activation_complete', sql`(${table.passwordHash} IS NULL) = (${table.activatedAt} IS NULL)`),
  uniqueIndex('users_username_unique').on(sql`lower(${table.username})`),
  uniqueIndex('users_email_unique').on(sql`lower(${table.email})`),
  uniqueIndex('users_single_ceo').on(table.role).where(sql`${table.role} = 'ceo'`),
])
