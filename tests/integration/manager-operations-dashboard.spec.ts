import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { readManagerOperationsDashboard } from '../../server/services/dashboards/manager-operations'

it('counts only open enquiries, active reservations and current handover reviews', async ({ onTestFinished }) => {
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
    binding.prepare("INSERT INTO users (id, name, username, email, phone, role) VALUES ('manager', 'Synthetic Manager', 'dashboard-manager', 'manager@example.test', '0000000000', 'manager')"),
    binding.prepare("INSERT INTO branches (id, name) VALUES ('branch', 'Synthetic branch')"),
    binding.prepare("INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number) VALUES ('customer', 'CUS-000001', 'Synthetic customer', '0000000001', 'customer@example.test', 'passport', 'TEST-MANAGER')"),
    binding.prepare(`INSERT INTO vehicles (id, reference, branch_id, make, model) VALUES
      ('sale-vehicle', 'VEH-2026-000001', 'branch', 'Synthetic', 'Sale'),
      ('reservation-vehicle', 'VEH-2026-000002', 'branch', 'Synthetic', 'Reservation')`),
    binding.prepare("INSERT INTO vehicle_approved_prices (id, vehicle_id, vehicle_version, amount_minor, approved_by, approved_at, reason) VALUES ('price', 'sale-vehicle', 1, 50000000, 'manager', 1, 'Synthetic approval')"),
    binding.prepare(`INSERT INTO reservations (id, reference, customer_id, vehicle_id, created_by, created_at, expires_at, status)
      VALUES ('reservation', 'RES-2026-000001', 'customer', 'reservation-vehicle', 'manager', ?, ?, 'active')`)
      .bind(now - day, now + day),
    binding.prepare(`INSERT INTO enquiries (id, reference, channel, name, message, created_at)
      VALUES ('recent', 'ENQ-2026-000001', 'website', 'Synthetic recent', 'Synthetic message', ?),
        ('older', 'ENQ-2026-000002', 'website', 'Synthetic older', 'Synthetic message', ?)`)
      .bind(now - 5 * day, now - 35 * day),
    binding.prepare(`INSERT INTO enquiry_status_events (id, enquiry_id, version, status, recorded_by, recorded_at)
      VALUES ('closed-event', 'recent', 1, 'closed', 'manager', ?)`)
      .bind(now - day),
    binding.prepare(`INSERT INTO sales (id, reference, customer_id, vehicle_id, approved_vehicle_price_id,
      selling_price_minor, down_payment_minor, final_settlement_source, created_by, created_by_role, created_at, expires_at)
      VALUES ('sale', 'SAL-2026-000001', 'customer', 'sale-vehicle', 'price',
        50000000, 10000000, 'customer', 'manager', 'manager', ?, ?)`)
      .bind(now - day, now + day),
    binding.prepare("INSERT INTO sale_confirmations (sale_id, confirmed_by, confirmed_at) VALUES ('sale', 'manager', ?)").bind(now - day),
    binding.prepare(`INSERT INTO sale_payments (id, reference, sale_id, stage, payer, method, status,
      amount_minor, paid_at, recorded_by, recorded_at)
      VALUES ('payment', 'PAY-2026-000001', 'sale', 'down_payment', 'customer', 'cash', 'pending',
        10000000, ?, 'manager', ?)`)
      .bind(now - day, now - day),
    binding.prepare(`INSERT INTO sale_handovers (id, sale_id, branch_id, version, collector_name,
      collector_id, collector_phone, collector_relationship, mileage, checklist, saved_by, saved_at)
      VALUES ('handover', 'sale', 'branch', 1, 'Synthetic collector', 'TEST-ID', '0000000000',
        'customer', 0, '{}', 'manager', ?)`)
      .bind(now - day),
    binding.prepare("INSERT INTO sale_handover_submissions (handover_id, handover_version, submitted_by, submitted_at) VALUES ('handover', 1, 'manager', ?)").bind(now - day),
  ])
  const db = drizzle(binding)
  expect(await readManagerOperationsDashboard(db, now)).toEqual({
    activeReservations: 1, openEnquiries: 1, confirmedSales: 1, pendingSalePayments: 1,
    handoversAwaitingReview: 1, enquiryComparison: { currentPeriod: 1, previousPeriod: 1 },
  })
  await binding.prepare(`INSERT INTO sale_handover_reviews
    (id, handover_id, handover_version, decision, reason, reviewed_by, reviewed_at)
    VALUES ('review', 'handover', 1, 'approve', 'Synthetic review', 'manager', ?)`)
    .bind(now).run()
  expect((await readManagerOperationsDashboard(db, now)).handoversAwaitingReview).toBe(0)
  expect((await readManagerOperationsDashboard(db, now, 7)).enquiryComparison)
    .toEqual({ currentPeriod: 1, previousPeriod: 0 })
}, 45_000)
