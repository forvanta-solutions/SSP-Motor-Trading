import { readdir, readFile } from 'node:fs/promises'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'

it('preserves recorded Bills of Lading and shipments when upgrading a populated import database', async ({ onTestFinished }) => {
  const emulator = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: 'export default { fetch() { return new Response("test") } }',
    d1Databases: ['DB'],
  }))
  onTestFinished(() => emulator.dispose())
  const binding = await emulator.getD1Database('DB')
  const directory = new URL('../../database/migrations/', import.meta.url)
  const files = (await readdir(directory)).filter(name => /^\d{4}_.+\.sql$/.test(name)).sort()

  async function applyMigration(file: string) {
    const migration = await readFile(new URL(file, directory), 'utf8')
    const statements = migration.split('--> statement-breakpoint').map(statement => statement.trim()).filter(Boolean)
    await binding.batch(statements.map(statement => binding.prepare(statement)))
  }

  const target = '0048_customer_import_drafts.sql'
  expect(files).toContain(target)
  for (const file of files.filter(file => file < target)) {
    await applyMigration(file)
  }

  await binding.batch([
    binding.prepare(`
      INSERT INTO users (id, name, username, email, phone, role)
      VALUES ('actor', 'Synthetic CEO', 'synthetic-migration-ceo', 'ceo@example.test', '+94771234098', 'ceo')
    `),
    binding.prepare("INSERT INTO branches (id, name) VALUES ('branch', 'Synthetic branch')"),
    binding.prepare(`
      INSERT INTO vehicles (id, reference, branch_id, make, model)
      VALUES ('vehicle', 'VEH-2025-000001', 'branch', 'Synthetic', 'Import')
    `),
    binding.prepare(`
      INSERT INTO vehicle_imports (
        id, reference, type, status, version, vehicle_id, purchased_at,
        bill_of_lading_approved_at, vehicle_requirements, created_by, created_at
      ) VALUES ('import', 'IMP-2025-000001', 'company_stock', 'purchased', 6, 'vehicle', 100, 200, 'Synthetic import', 'actor', 50)
    `),
    binding.prepare(`
      INSERT INTO import_bill_of_lading_decisions (id, import_id, import_version, decision, decided_at, recorded_at, decided_by, notes)
      VALUES ('rejection', 'import', 3, 'reject', 150, 151, 'actor', 'Synthetic rejection'),
             ('approval', 'import', 4, 'approve', 200, 201, 'actor', 'Synthetic approval')
    `),
    binding.prepare(`
      INSERT INTO import_shipments (import_id, method, shipped_at, notes, recorded_by, recorded_at, arrived_in_sri_lanka_at)
      VALUES ('import', 'container', 300, 'Synthetic shipment', 'actor', 301, 400)
    `),
  ])
  const decisions = binding.prepare('SELECT * FROM import_bill_of_lading_decisions ORDER BY import_version')
  const shipments = binding.prepare('SELECT * FROM import_shipments ORDER BY import_id')
  const imports = binding.prepare('SELECT * FROM vehicle_imports ORDER BY id')
  const before = await binding.batch([decisions, shipments, imports])

  await applyMigration(target)

  const after = await binding.batch([decisions, shipments, imports])
  expect(before.map(result => result.results.length)).toEqual([2, 1, 1])
  expect(after.map(result => result.results)).toEqual(before.map(result => result.results))
  expect((await binding.prepare('PRAGMA foreign_key_check').all()).results).toEqual([])
  await expect(binding.prepare("DELETE FROM vehicle_imports WHERE id = 'import'").run()).rejects.toThrow(/foreign key/i)
}, 30_000)
