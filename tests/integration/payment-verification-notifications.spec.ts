import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { publishPaymentVerificationNotifications } from '../../server/services/notifications/publish-payment-verifications'
import { readNotifications } from '../../server/services/notifications/read-notifications'
import { updateNotification } from '../../server/services/notifications/update-notification'

it('deduplicates sale and import verification alerts for active CEO and Managers', async ({ onTestFinished }) => {
  const emulator = new Miniflare(convertV4MiniflareOptions({
    modules: true, script: 'export default { fetch() { return new Response("test") } }', d1Databases: ['DB'],
  }))
  onTestFinished(() => emulator.dispose())
  const binding = await emulator.getD1Database('DB')
  const directory = new URL('../../database/migrations/', import.meta.url)
  const files = (await readdir(directory)).filter(name => /^\d{4}_.+\.sql$/.test(name)).sort()
  for (const file of files) {
    const migration = await readFile(new URL(file, directory), 'utf8')
    await binding.batch(migration.split('--> statement-breakpoint').map(value => value.trim())
      .filter(Boolean).map(statement => binding.prepare(statement)))
  }
  const now = Date.parse('2026-12-14T12:00:00+05:30')
  await binding.batch([
    binding.prepare("INSERT INTO branches (id, name) VALUES ('branch', 'Synthetic branch')"),
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at, disabled_at)
      VALUES ('ceo', 'CEO', 'payment-ceo', 'ceo@example.test', '1', 'ceo', 'hash', 1, NULL),
        ('manager', 'Manager', 'payment-manager', 'manager@example.test', '2', 'manager', 'hash', 1, NULL),
        ('staff', 'Staff', 'payment-staff', 'staff@example.test', '3', 'staff', 'hash', 1, NULL),
        ('disabled', 'Disabled', 'payment-disabled', 'disabled@example.test', '4', 'manager', 'hash', 1, 2)`),
    binding.prepare(`INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number)
      VALUES ('customer', 'CUS-999997', 'Synthetic', '5', 'customer@example.test', 'passport', 'TEST')`),
    binding.prepare(`INSERT INTO vehicles (id, reference, branch_id, make, model)
      VALUES ('vehicle', 'VEH-2026-999997', 'branch', 'Synthetic', 'Vehicle')`),
    binding.prepare(`INSERT INTO vehicle_approved_prices (id, vehicle_id, vehicle_version, amount_minor, approved_by, approved_at, reason)
      VALUES ('price', 'vehicle', 1, 1000, 'ceo', 1, 'Synthetic')`),
    binding.prepare(`INSERT INTO sales (id, reference, customer_id, vehicle_id, approved_vehicle_price_id,
      selling_price_minor, down_payment_minor, final_settlement_source, created_by, created_by_role, created_at, expires_at)
      VALUES ('sale', 'SAL-2026-999997', 'customer', 'vehicle', 'price', 1000, 1000, 'customer', 'manager', 'manager', 1, ?)`)
      .bind(now + 60_000),
    binding.prepare("INSERT INTO sale_confirmations (sale_id, confirmed_by, confirmed_at) VALUES ('sale', 'ceo', 2)"),
    binding.prepare(`INSERT INTO vehicle_imports
      (id, reference, type, status, vehicle_requirements, created_by, created_at)
      VALUES ('import', 'IMP-2026-999997', 'customer_specific', 'confirmed', 'Synthetic request', 'manager', 1)`),
    binding.prepare(`INSERT INTO customer_import_terms
      (import_id, customer_id, price_basis, selling_price_minor, advance_minor, down_payment_minor,
        down_payment_timing, final_settlement_source)
      VALUES ('import', 'customer', 'fixed', 1000, 100, 100, 'Before handover', 'customer')`),
    binding.prepare(`INSERT INTO sale_payments
      (id, reference, sale_id, stage, payer, method, status, amount_minor, paid_at, recorded_by, recorded_at)
      VALUES ('sale-payment', 'PAY-2026-999997', 'sale', 'down_payment', 'customer', 'cash', 'pending', 100, ?, 'manager', ?)`)
      .bind(now - 1, now - 1),
    binding.prepare(`INSERT INTO import_payments
      (id, reference, import_id, stage, payer, method, status, amount_minor, paid_at, recorded_by, recorded_at)
      VALUES ('import-payment', 'PAY-2026-999996', 'import', 'advance', 'customer', 'cash', 'pending', 100, ?, 'manager', ?)`)
      .bind(now - 1, now - 1),
  ])
  const db = drizzle(binding)
  expect(await publishPaymentVerificationNotifications(db, now)).toEqual({ sale: 2, customerImport: 2 })
  expect(await publishPaymentVerificationNotifications(db, now)).toEqual({ sale: 0, customerImport: 0 })
  expect((await readNotifications(db, 'staff', 1)).notifications).toHaveLength(0)
  expect((await readNotifications(db, 'disabled', 1)).notifications).toHaveLength(0)
  const own = (await readNotifications(db, 'manager', 1)).notifications
  expect(own).toHaveLength(2)
  expect(own.map(row => row.eventType).sort()).toEqual([
    'import_payment_verification_requested', 'sale_payment_verification_requested',
  ])
  expect(own.find(row => row.eventType === 'import_payment_verification_requested')).toMatchObject({
    recordReference: 'PAY-2026-999996', importReference: 'IMP-2026-999997', importStage: 'advance',
  })
  const id = own[0]?.id ?? ''
  expect(await updateNotification(db, 'staff', id, 'read', now)).toBe(false)
  expect(await updateNotification(db, 'manager', id, 'read', now)).toBe(true)
  await binding.prepare("UPDATE users SET role = 'staff' WHERE id = 'manager'").run()
  expect((await readNotifications(db, 'manager', 1)).notifications).toHaveLength(0)
  expect(await updateNotification(db, 'manager', id, 'archive', now)).toBe(false)
}, 45_000)
