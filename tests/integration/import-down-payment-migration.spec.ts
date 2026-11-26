import { readdir, readFile } from 'node:fs/promises'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'

it('adds import down payments and non-cash methods while preserving existing payment relationships', async ({ onTestFinished }) => {
  const emulator = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: 'export default { fetch() { return new Response("test") } }',
    d1Databases: ['DB'],
  }))
  onTestFinished(() => emulator.dispose())
  const binding = await emulator.getD1Database('DB')
  const directory = new URL('../../database/migrations/', import.meta.url)
  const target = '0076_import_down_payment_stage.sql'

  async function applyMigration(file: string) {
    const migration = await readFile(new URL(file, directory), 'utf8')
    const statements = migration.split('--> statement-breakpoint').map(statement => statement.trim()).filter(Boolean)
    await binding.batch(statements.map(statement => binding.prepare(statement)))
  }

  const files = (await readdir(directory)).filter(file => /^\d{4}_.+\.sql$/.test(file)).sort()
  for (const file of files.filter(file => file < target)) await applyMigration(file)

  const insertPayment = `INSERT INTO import_payments (id, reference, import_id, stage, payer, method, status, amount_minor, paid_at, recorded_by, recorded_at)
    VALUES (?, ?, 'import', ?, 'customer', 'cash', 'verified', 20, 1, 'actor', 1)`
  await binding.batch([
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role)
      VALUES ('actor', 'Synthetic CEO', 'test-ceo', 'ceo@example.test', '+94771234099', 'ceo')`),
    binding.prepare("INSERT INTO branches (id, name) VALUES ('branch', 'Synthetic branch')"),
    binding.prepare(`INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number)
      VALUES ('customer', 'CUS-000001', 'Synthetic customer', '+94771234098', 'customer@example.test', 'passport', 'TEST-IMPORT')`),
    binding.prepare("INSERT INTO vehicles (id, reference, branch_id, make, model) VALUES ('vehicle', 'VEH-2026-000001', 'branch', 'Synthetic', 'Import')"),
    binding.prepare(`INSERT INTO vehicle_imports (id, reference, type, status, vehicle_id, purchased_at, vehicle_requirements, created_by, created_at)
      VALUES ('import', 'IMP-2026-000001', 'customer_specific', 'purchased', 'vehicle', 1, 'Synthetic vehicle', 'actor', 1)`),
    binding.prepare(`INSERT INTO customer_import_terms (import_id, customer_id, price_basis, selling_price_minor, advance_minor, down_payment_minor, down_payment_timing, final_settlement_source)
      VALUES ('import', 'customer', 'fixed', 100, 20, 30, 'Before delivery', 'customer')`),
    binding.prepare(`INSERT INTO customer_import_final_prices (id, import_id, amount_minor, approved_by, approved_at, reason)
      VALUES ('price', 'import', 100, 'actor', 1, 'Synthetic price')`),
    binding.prepare(`INSERT INTO sales (id, reference, customer_id, vehicle_id, import_id, approved_import_price_id,
      selling_price_minor, down_payment_minor, advance_minor, final_settlement_source, created_by, created_by_role, created_at)
      VALUES ('sale', 'SAL-2026-000001', 'customer', 'vehicle', 'import', 'price', 100, 30, 20, 'customer', 'actor', 'ceo', 1)`),
    binding.prepare(insertPayment).bind('advance', 'PAY-2026-000001', 'advance'),
    binding.prepare(`INSERT INTO import_payment_decisions (id, payment_id, decision, reason, receipt_reference, decided_by, decided_at)
      VALUES ('receipt', 'advance', 'verify', 'Synthetic verification', 'REC-2026-000001', 'actor', 1)`),
    binding.prepare(`INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      VALUES ('transfer', 'sale', 'sale', 'approve_import_payment_transfer', 'actor', 1)`),
    binding.prepare("INSERT INTO sale_import_payment_transfers (payment_id, sale_id, approval_event_id) VALUES ('advance', 'sale', 'transfer')"),
    binding.prepare(`INSERT INTO payment_corrections (id, import_payment_id, kind, amount_delta_minor, corrected_description, reason, evidence_object_key, authorized_by, authorized_at)
      VALUES ('correction', 'advance', 'description', 0, 'Synthetic description', 'Synthetic correction', 'correction.pdf', 'actor', 1)`),
    binding.prepare(`INSERT INTO payment_refunds (id, reference, import_payment_id, amount_minor, reason, authorized_by, authorized_at)
      VALUES ('refund', 'REF-2026-000001', 'advance', 5, 'Synthetic refund', 'actor', 1)`),
    binding.prepare(`INSERT INTO payment_refund_executions (refund_id, method, executed_at, evidence_object_key, recorded_by, recorded_at)
      VALUES ('refund', 'cash', 1, 'refund.pdf', 'actor', 1)`),
    binding.prepare(`INSERT INTO payment_refund_decisions (refund_id, decision, reason, decided_by, decided_at)
      VALUES ('refund', 'verify', 'Synthetic verification', 'actor', 1)`),
  ])

  const tables = ['import_payments', 'import_payment_decisions', 'sale_import_payment_transfers', 'payment_corrections',
    'payment_refunds', 'payment_refund_executions', 'payment_refund_decisions']
  const readHistory = () => binding.batch(tables.map(table => binding.prepare(`SELECT * FROM ${table}`)))
  const before = (await readHistory()).map(result => result.results)
  await applyMigration(target)
  expect((await readHistory()).map(result => result.results)).toEqual(before)
  expect((await binding.prepare('PRAGMA foreign_key_check').all()).results).toEqual([])

  await binding.prepare(insertPayment).bind('down', 'PAY-2026-000002', 'down_payment').run()
  await expect(binding.prepare(insertPayment).bind('final', 'PAY-2026-000003', 'final_balance').run()).rejects.toThrow()

  const beforeNonCash = (await readHistory()).map(result => result.results)
  await applyMigration('0077_import_noncash_payments.sql')
  expect((await readHistory()).map(result => result.results)).toMatchObject(beforeNonCash)
  expect((await binding.prepare('PRAGMA foreign_key_check').all()).results).toEqual([])
  const addCheque = binding.prepare(`INSERT INTO import_payments (id, reference, import_id, stage, payer, method,
    amount_minor, paid_at, recorded_by, recorded_at, evidence_object_key)
    VALUES ('cheque', 'PAY-2026-000003', 'import', 'down_payment', 'customer', 'cheque', 5, 1, 'actor', 1, ?)`)
  await expect(addCheque.bind(null).run()).rejects.toThrow()
  await addCheque.bind('cheque.pdf').run()
  expect(await binding.prepare("SELECT status, evidence_object_key FROM import_payments WHERE id = 'cheque'").first())
    .toMatchObject({ status: 'pending', evidence_object_key: 'cheque.pdf' })
}, 30_000)
