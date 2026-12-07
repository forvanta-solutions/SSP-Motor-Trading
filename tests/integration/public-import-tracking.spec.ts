import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { readPublicImportTracking } from '../../server/services/public/import-tracking'
import { publicImportTrackingSchema } from '../../shared/validation/public-import-tracking'

it('reveals only active milestones for the matching customer phone and closes at cancellation, revocation or completion', async ({ onTestFinished }) => {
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
  const input = publicImportTrackingSchema.parse({ reference: 'imp-2026-000001', phone: '0771234567', turnstileToken: 'synthetic' })
  expect(input).toMatchObject({ reference: 'IMP-2026-000001', phone: '+94771234567' })
  expect(publicImportTrackingSchema.safeParse({ ...input, reference: 'ENQ-2026-000001' }).success).toBe(false)
  await binding.batch([
    binding.prepare("INSERT INTO users (id, name, username, email, phone, role) VALUES ('actor', 'Synthetic CEO', 'tracking-ceo', 'ceo@example.test', '+94771234098', 'ceo')"),
    binding.prepare("INSERT INTO branches (id, name) VALUES ('branch', 'Synthetic branch')"),
    binding.prepare("INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number) VALUES ('customer', 'CUS-000001', 'Synthetic Customer', '+94771234567', 'customer@example.test', 'nic', '000000000V')"),
    binding.prepare("INSERT INTO vehicles (id, reference, branch_id, make, model, manufacture_year, customs_cleared_at, branch_arrived_at) VALUES ('vehicle', 'VEH-2026-000001', 'branch', 'Synthetic', 'Model', 2025, 500, 600)"),
    binding.prepare("INSERT INTO vehicle_imports (id, reference, type, status, vehicle_id, purchased_at, bill_of_lading_approved_at, vehicle_requirements, created_by, created_at) VALUES ('import', 'IMP-2026-000001', 'customer_specific', 'purchased', 'vehicle', 200, 300, 'Private customer requirements', 'actor', 100)"),
    binding.prepare("INSERT INTO customer_import_terms (import_id, customer_id, price_basis, selling_price_minor, advance_minor, down_payment_minor, down_payment_timing, final_settlement_source) VALUES ('import', 'customer', 'fixed', 100000000, 10000000, 30000000, 'Before handover', 'customer')"),
    binding.prepare("INSERT INTO import_shipments (import_id, method, shipped_at, recorded_by, recorded_at, arrived_in_sri_lanka_at) VALUES ('import', 'container', 350, 'actor', 400, 450)"),
    binding.prepare("INSERT INTO vehicle_imports (id, reference, type, status, vehicle_requirements, created_by, created_at) VALUES ('draft', 'IMP-2026-000002', 'customer_specific', 'draft', 'Private draft', 'actor', 100)"),
    binding.prepare("INSERT INTO customer_import_terms (import_id, customer_id, price_basis, selling_price_minor, advance_minor, down_payment_minor, down_payment_timing, final_settlement_source) VALUES ('draft', 'customer', 'fixed', 100000000, 10000000, 30000000, 'Before handover', 'customer')"),
  ])
  const db = drizzle(binding)
  expect(await readPublicImportTracking(db, input.reference, '+94770000000')).toBeNull()
  expect(await readPublicImportTracking(db, 'IMP-2026-000002', input.phone)).toBeNull()
  const result = await readPublicImportTracking(db, input.reference, input.phone)
  expect(result?.milestones).toEqual([
    'Import order confirmed', 'Vehicle purchased', 'Shipping document approved',
    'Vehicle shipped', 'Arrived in Sri Lanka', 'Customs cleared', 'Arrived at SSP branch',
  ])
  expect(result?.vehicle).toEqual({ make: 'Synthetic', model: 'Model', manufactureYear: 2025 })
  expect(Object.keys(result ?? {})).toEqual(['reference', 'vehicle', 'milestones'])
  expect(JSON.stringify(result)).not.toContain('Private customer requirements')

  await binding.prepare("UPDATE vehicle_imports SET tracking_revoked_at = 700 WHERE id = 'import'").run()
  expect(await readPublicImportTracking(db, input.reference, input.phone)).toBeNull()
  await binding.prepare("UPDATE vehicle_imports SET tracking_revoked_at = NULL, cancelled_at = 700 WHERE id = 'import'").run()
  expect(await readPublicImportTracking(db, input.reference, input.phone)).toBeNull()
  await binding.prepare("UPDATE vehicle_imports SET cancelled_at = NULL, released_at = 700 WHERE id = 'import'").run()
  expect(await readPublicImportTracking(db, input.reference, input.phone)).toBeNull()
}, 45_000)
