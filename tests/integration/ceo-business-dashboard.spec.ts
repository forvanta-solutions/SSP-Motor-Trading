import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { readCeoBusinessDashboard } from '../../server/services/dashboards/ceo-business'

it('counts current CEO work without treating cancelled sales or expired reservations as active', async ({ onTestFinished }) => {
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
  const now = Date.now()
  const day = 24 * 60 * 60 * 1000
  await binding.batch([
    binding.prepare("INSERT INTO users (id, name, username, email, phone, role) VALUES ('ceo', 'Synthetic CEO', 'business-ceo', 'ceo@example.test', '0000000000', 'ceo')"),
    binding.prepare("INSERT INTO branches (id, name) VALUES ('branch', 'Synthetic branch')"),
    binding.prepare("INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number) VALUES ('customer', 'CUS-000001', 'Synthetic customer', '0000000001', 'customer@example.test', 'passport', 'TEST-DASHBOARD')"),
    binding.prepare(`INSERT INTO vehicles (id, reference, branch_id, make, model) VALUES
      ('vehicle-1', 'VEH-2026-000001', 'branch', 'Synthetic', 'One'),
      ('vehicle-2', 'VEH-2026-000002', 'branch', 'Synthetic', 'Two'),
      ('vehicle-3', 'VEH-2026-000003', 'branch', 'Synthetic', 'Three')`),
    binding.prepare(`INSERT INTO vehicle_approved_prices (id, vehicle_id, vehicle_version, amount_minor, approved_by, approved_at, reason)
      VALUES ('price-1', 'vehicle-1', 1, 50000000, 'ceo', 1, 'Synthetic approval'),
        ('price-2', 'vehicle-2', 1, 50000000, 'ceo', 1, 'Synthetic approval')`),
    binding.prepare(`INSERT INTO reservations (id, reference, customer_id, vehicle_id, created_by, created_at, expires_at, status)
      VALUES ('active', 'RES-2026-000001', 'customer', 'vehicle-3', 'ceo', ?, ?, 'active'),
        ('expired', 'RES-2026-000002', 'customer', 'vehicle-2', 'ceo', ?, ?, 'active')`)
      .bind(now - day, now + day, now - 2 * day, now - day),
    binding.prepare(`INSERT INTO vehicle_imports (id, reference, type, status, vehicle_requirements, created_by, created_at)
      VALUES ('import', 'IMP-2026-000001', 'customer_specific', 'confirmed', 'Synthetic requirements', 'ceo', ?)`)
      .bind(now - day),
    binding.prepare(`INSERT INTO customer_import_terms (import_id, customer_id, price_basis, selling_price_minor,
      advance_minor, down_payment_minor, down_payment_timing, final_settlement_source)
      VALUES ('import', 'customer', 'fixed', 50000000, 10000000, 10000000, 'Before handover', 'customer')`),
    binding.prepare(`INSERT INTO sales (id, reference, customer_id, vehicle_id, approved_vehicle_price_id,
      selling_price_minor, down_payment_minor, final_settlement_source, created_by, created_by_role, created_at, expires_at)
      VALUES ('sale-1', 'SAL-2026-000001', 'customer', 'vehicle-1', 'price-1',
        50000000, 10000000, 'customer', 'ceo', 'ceo', ?, ?),
        ('sale-2', 'SAL-2026-000002', 'customer', 'vehicle-2', 'price-2',
        50000000, 10000000, 'customer', 'ceo', 'ceo', ?, ?)`)
      .bind(now - 5 * day, now + day, now - 35 * day, now + day),
    binding.prepare(`INSERT INTO sale_confirmations (sale_id, confirmed_by, confirmed_at)
      VALUES ('sale-1', 'ceo', ?), ('sale-2', 'ceo', ?)`)
      .bind(now - 5 * day, now - 35 * day),
    binding.prepare("INSERT INTO sale_cancellation_authorizations (sale_id, reason, authorized_by, authorized_at) VALUES ('sale-2', 'Synthetic cancellation', 'ceo', ?)").bind(now - day),
    binding.prepare(`INSERT INTO sale_payments (id, reference, sale_id, stage, payer, method, status,
      amount_minor, paid_at, recorded_by, recorded_at)
      VALUES ('sale-payment', 'PAY-2026-000001', 'sale-1', 'down_payment', 'customer', 'cash', 'pending',
        10000000, ?, 'ceo', ?)`)
      .bind(now - day, now - day),
    binding.prepare(`INSERT INTO import_payments (id, reference, import_id, stage, payer, method, status,
      amount_minor, paid_at, recorded_by, recorded_at)
      VALUES ('import-payment', 'PAY-2026-000002', 'import', 'advance', 'customer', 'cash', 'pending',
        10000000, ?, 'ceo', ?)`)
      .bind(now - day, now - day),
  ])
  const result = await readCeoBusinessDashboard(drizzle(binding), now)
  expect(result).toEqual({
    activeReservations: 1, activeCustomerImports: 1, confirmedSales: 1,
    pendingPaymentVerifications: 2, completedHandovers: 0,
    confirmationComparison: { currentPeriod: 1, previousPeriod: 1 },
  })
  expect(Object.keys(result)).not.toContain('customerName')
}, 45_000)
