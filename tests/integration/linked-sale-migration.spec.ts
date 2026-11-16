import { readdir, readFile } from 'node:fs/promises'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'

it('preserves direct and reservation sale drafts when adding linked import sales', async ({ onTestFinished }) => {
  const emulator = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: 'export default { fetch() { return new Response("test") } }',
    d1Databases: ['DB'],
  }))
  onTestFinished(() => emulator.dispose())
  const binding = await emulator.getD1Database('DB')
  const directory = new URL('../../database/migrations/', import.meta.url)
  const target = '0062_linked_import_sale_drafts.sql'

  async function applyMigration(file: string) {
    const migration = await readFile(new URL(file, directory), 'utf8')
    const statements = migration.split('--> statement-breakpoint').map(statement => statement.trim()).filter(Boolean)
    await binding.batch(statements.map(statement => binding.prepare(statement)))
  }

  const files = (await readdir(directory)).filter(name => /^\d{4}_.+\.sql$/.test(name)).sort()
  for (const file of files.filter(file => file < target)) {
    await applyMigration(file)
  }

  await binding.batch([
    binding.prepare(`
      INSERT INTO users (id, name, username, email, phone, role)
      VALUES ('actor', 'Synthetic Manager', 'migration-manager', 'manager@example.test', '+94771234098', 'manager')
    `),
    binding.prepare("INSERT INTO branches (id, name) VALUES ('branch', 'Synthetic branch')"),
    binding.prepare(`
      INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number)
      VALUES ('customer', 'CUS-000001', 'Synthetic customer', '+94771234099', 'customer@example.test', 'passport', 'TEST-SALE')
    `),
    binding.prepare(`
      INSERT INTO vehicles (id, reference, branch_id, make, model)
      VALUES ('vehicle1', 'VEH-2026-000001', 'branch', 'Synthetic', 'Direct'),
             ('vehicle2', 'VEH-2026-000002', 'branch', 'Synthetic', 'Reserved')
    `),
    binding.prepare(`
      INSERT INTO vehicle_approved_prices (id, vehicle_id, vehicle_version, amount_minor, approved_by, approved_at, reason)
      VALUES ('price1', 'vehicle1', 1, 4000000000, 'actor', 1, 'Synthetic price'),
             ('price2', 'vehicle2', 1, 4200000000, 'actor', 1, 'Synthetic price')
    `),
    binding.prepare(`
      INSERT INTO reservations (id, reference, customer_id, vehicle_id, created_by, created_at, expires_at, status)
      VALUES ('reservation', 'RES-2026-000001', 'customer', 'vehicle2', 'actor', 1, 100, 'converted')
    `),
    binding.prepare(`
      INSERT INTO sales (
        id, reference, customer_id, vehicle_id, reservation_id, approved_vehicle_price_id, selling_price_minor,
        down_payment_minor, final_settlement_source, created_by, created_by_role, created_at, expires_at
      ) VALUES ('direct', 'SAL-2026-000001', 'customer', 'vehicle1', NULL, 'price1', 4000000000, 3500000000, 'customer', 'actor', 'manager', 10, 86400010),
               ('converted', 'SAL-2026-000002', 'customer', 'vehicle2', 'reservation', 'price2', 4200000000, 3500000000, 'both', 'actor', 'manager', 10, 86400010)
    `),
    binding.prepare(`
      INSERT INTO vehicle_allocations (vehicle_id, owner_type, owner_id, acquired_at)
      VALUES ('vehicle1', 'sale', 'direct', 10), ('vehicle2', 'sale', 'converted', 10)
    `),
  ])
  const before = await binding.prepare('SELECT * FROM sales ORDER BY id').all()
  const allocations = binding.prepare('SELECT * FROM vehicle_allocations ORDER BY vehicle_id')
  const originalAllocations = await allocations.all()

  await applyMigration(target)

  expect((await binding.prepare('SELECT * FROM sales ORDER BY id').all()).results)
    .toEqual(before.results.map(sale => ({ ...sale, import_id: null, approved_import_price_id: null, advance_minor: null })))
  expect((await allocations.all()).results).toEqual(originalAllocations.results)
  expect((await binding.prepare('PRAGMA foreign_key_check').all()).results).toEqual([])
}, 30_000)
