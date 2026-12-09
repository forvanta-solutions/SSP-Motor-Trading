import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { readStaffOperationsDashboard } from '../../server/services/dashboards/staff-operations'

it('counts Staff work without returning price, customer identity or payment data', async ({ onTestFinished }) => {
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
    binding.prepare("INSERT INTO users (id, name, username, email, phone, role) VALUES ('staff', 'Synthetic Staff', 'staff-dashboard', 'staff@example.test', '0000000000', 'staff')"),
    binding.prepare("INSERT INTO branches (id, name) VALUES ('branch', 'Synthetic branch')"),
    binding.prepare("INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number) VALUES ('customer', 'CUS-000001', 'Synthetic customer', '0000000001', 'customer@example.test', 'passport', 'TEST-STAFF')"),
    binding.prepare("INSERT INTO vehicles (id, reference, branch_id, make, model) VALUES ('vehicle', 'VEH-2026-000001', 'branch', 'Synthetic', 'Model')"),
    binding.prepare(`INSERT INTO reservations (id, reference, customer_id, vehicle_id, created_by, created_at, expires_at, status)
      VALUES ('reservation', 'RES-2026-000001', 'customer', 'vehicle', 'staff', ?, ?, 'active')`)
      .bind(now - day, now + day),
    binding.prepare(`INSERT INTO enquiries (id, reference, channel, name, message, created_at)
      VALUES ('recent', 'ENQ-2026-000001', 'website', 'Synthetic recent', 'Synthetic message', ?),
        ('older', 'ENQ-2026-000002', 'website', 'Synthetic older', 'Synthetic message', ?)`)
      .bind(now - 5 * day, now - 35 * day),
    binding.prepare("INSERT INTO enquiry_status_events (id, enquiry_id, version, status, recorded_by, recorded_at) VALUES ('closed', 'older', 1, 'closed', 'staff', ?)").bind(now - day),
    binding.prepare(`INSERT INTO appointment_requests (enquiry_id, kind, preferred_at)
      VALUES ('recent', 'showroom', ?), ('older', 'showroom', ?)`)
      .bind(now + day, now + day),
    binding.prepare(`INSERT INTO appointment_decisions (id, enquiry_id, version, decision, scheduled_at, decided_by, decided_at)
      VALUES ('decision', 'older', 1, 'confirm', ?, 'staff', ?)`)
      .bind(now + day, now - day),
    binding.prepare(`INSERT INTO vehicle_imports (id, reference, type, status, vehicle_requirements, created_by, created_at)
      VALUES ('active-import', 'IMP-2026-000001', 'company_stock', 'draft', 'Synthetic import', 'staff', ?),
        ('cancelled-import', 'IMP-2026-000002', 'company_stock', 'draft', 'Synthetic import', 'staff', ?)`)
      .bind(now - day, now - day),
  ])
  await binding.prepare("UPDATE vehicle_imports SET cancelled_at = ? WHERE id = 'cancelled-import'").bind(now).run()
  const db = drizzle(binding)
  const result = await readStaffOperationsDashboard(db, now)
  expect(result).toEqual({
    openEnquiries: 1, appointmentRequestsWithoutDecision: 1, activeReservations: 1,
    activeImports: 1, handoverCases: 0,
    enquiryComparison: { currentPeriod: 1, previousPeriod: 1 },
  })
  expect(JSON.stringify(result)).not.toMatch(/customer|identity|price|payment|commission/i)
}, 45_000)
