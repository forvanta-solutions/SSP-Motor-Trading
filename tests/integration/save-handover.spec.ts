import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { saveHandover } from '../../server/services/sales/save-handover'
import { finalizeHandover } from '../../server/services/sales/finalize-handover'
import { handoverChecklistKeys, saveHandoverSchema } from '../../shared/validation/handover'

it('saves one concurrent draft, retains collector ID on edit and blocks cancellation-pending sales', async ({ onTestFinished }) => {
  const emulator = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: 'export default { fetch() { return new Response("test") } }',
    d1Databases: ['DB'],
  }))
  onTestFinished(() => emulator.dispose())
  const binding = await emulator.getD1Database('DB')
  const directory = new URL('../../database/migrations/', import.meta.url)
  const files = (await readdir(directory)).filter(name => /^\d{4}_.+\.sql$/.test(name)).sort()
  for (const file of files) {
    const migration = await readFile(new URL(file, directory), 'utf8')
    const statements = migration.split('--> statement-breakpoint').map(statement => statement.trim()).filter(Boolean)
    await binding.batch(statements.map(statement => binding.prepare(statement)))
  }

  const now = Date.now()
  await binding.batch([
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at)
      VALUES ('actor', 'Synthetic Manager', 'handover-manager', 'manager@example.test', '0000000000', 'manager', 'test', 1)`),
    binding.prepare(`INSERT INTO user_sessions (id, user_id, token_digest, created_at, expires_at)
      VALUES ('session', 'actor', 'synthetic-token-digest', ?, ?)`).bind(now, now + 8 * 60 * 60 * 1000),
    binding.prepare("INSERT INTO branches (id, name) VALUES ('branch', 'Synthetic branch')"),
    binding.prepare(`INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number)
      VALUES ('customer', 'CUS-000001', 'Synthetic customer', '+94771234099', 'customer@example.test', 'passport', 'TEST-SALE')`),
    binding.prepare(`INSERT INTO vehicles (id, reference, branch_id, make, model)
      VALUES ('vehicle', 'VEH-2026-000001', 'branch', 'Synthetic', 'Stock')`),
    binding.prepare(`INSERT INTO vehicle_approved_prices (id, vehicle_id, vehicle_version, amount_minor, approved_by, approved_at, reason)
      VALUES ('price', 'vehicle', 1, 4000000000, 'actor', 1, 'Synthetic price')`),
    binding.prepare(`INSERT INTO sales (id, reference, customer_id, vehicle_id, approved_vehicle_price_id,
      selling_price_minor, down_payment_minor, final_settlement_source, created_by, created_by_role, created_at, expires_at)
      VALUES ('sale', 'SAL-2026-000001', 'customer', 'vehicle', 'price', 4000000000, 3500000000, 'customer', 'actor', 'manager', 10, 86400010)`),
    binding.prepare(`INSERT INTO vehicle_allocations (vehicle_id, owner_type, owner_id, acquired_at)
      VALUES ('vehicle', 'sale', 'sale', 10)`),
  ])

  const db = drizzle(binding)
  const input = saveHandoverSchema.parse({
    version: 0, collectorName: 'Synthetic collector', collectorId: 'TEST-ID',
    collectorPhone: '0000000000', collectorRelationship: '', mileage: 10, deliveredAt: null,
    checklist: Object.fromEntries(handoverChecklistKeys.map(key => [key, 'pending'])),
  })
  expect(await saveHandover(db, 'session', 'sale', input)).toBeNull()
  await binding.prepare(`INSERT INTO sale_confirmations (sale_id, confirmed_by, confirmed_at)
    VALUES ('sale', 'actor', 20)`).run()

  const results = await Promise.all([
    saveHandover(db, 'session', 'sale', input),
    saveHandover(db, 'session', 'sale', { ...input, mileage: 20 }),
  ])
  expect(results.filter(Boolean)).toEqual([{ version: 1 }])
  expect(await saveHandover(db, 'session', 'sale', { ...input, version: 1, collectorId: undefined }))
    .toEqual({ version: 2 })
  expect(await binding.prepare('SELECT version, collector_id, branch_id FROM sale_handovers').first())
    .toEqual({ version: 2, collector_id: 'TEST-ID', branch_id: 'branch' })

  await binding.prepare(`INSERT INTO sale_cancellation_authorizations (sale_id, reason, authorized_by, authorized_at)
    VALUES ('sale', 'Synthetic cancellation', 'actor', 30)`).run()
  expect(await saveHandover(db, 'session', 'sale', { ...input, version: 2 })).toBeNull()
  const audit = await binding.prepare(`SELECT resulting_version FROM business_audit_events
    WHERE entity_type = 'handover' ORDER BY resulting_version`).all()
  expect(audit.results).toEqual([{ resulting_version: 1 }, { resulting_version: 2 }])

  await binding.prepare("DELETE FROM sale_cancellation_authorizations WHERE sale_id = 'sale'").run()
  await binding.prepare('UPDATE vehicles SET branch_arrived_at = 50 WHERE id = ?').bind('vehicle').run()
  expect(await saveHandover(db, 'session', 'sale', {
    ...input, version: 2, deliveredAt: '2026-12-13T10:00:00+05:30',
    checklist: Object.fromEntries(handoverChecklistKeys.map(key => [key, 'complete'])) as typeof input.checklist,
  })).toEqual({ version: 3 })
  const handover = await binding.prepare("SELECT id FROM sale_handovers WHERE sale_id = 'sale'").first<{ id: string }>()
  expect(handover).not.toBeNull()
  await binding.batch([
    binding.prepare(`INSERT INTO sale_handover_submissions (handover_id, handover_version, submitted_by, submitted_at)
      VALUES (?, 3, 'actor', 60)`).bind(handover!.id),
    binding.prepare(`INSERT INTO sale_handover_reviews (id, handover_id, handover_version, decision, reason, reviewed_by, reviewed_at)
      VALUES ('review', ?, 3, 'approve', '', 'actor', 70)`).bind(handover!.id),
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at)
      VALUES ('ceo', 'Synthetic CEO', 'handover-ceo', 'ceo@example.test', '0000000000', 'ceo', 'test', 1)`),
    binding.prepare(`INSERT INTO user_sessions (id, user_id, token_digest, created_at, expires_at, mfa_verified_at)
      VALUES ('ceo-session', 'ceo', 'ceo-token-digest', ?, ?, ?)`)
      .bind(now, now + 8 * 60 * 60 * 1000, now),
  ])
  expect(await finalizeHandover(db, 'ceo-session', 'sale', 3)).toBe(false)
  await binding.batch([
    binding.prepare(`INSERT INTO sale_payments (id, reference, sale_id, stage, payer, method, status,
      amount_minor, paid_at, recorded_by, recorded_at)
      VALUES ('down', 'PAY-2026-000001', 'sale', 'down_payment', 'customer', 'cash', 'verified',
        3500000000, 80, 'actor', 80)`),
    binding.prepare(`INSERT INTO sale_payments (id, reference, sale_id, stage, payer, method, status,
      amount_minor, paid_at, recorded_by, recorded_at)
      VALUES ('final', 'PAY-2026-000002', 'sale', 'final_balance', 'customer', 'cash', 'verified',
        500000000, 80, 'actor', 80)`),
  ])
  expect(await finalizeHandover(db, 'ceo-session', 'sale', 3)).toBe(true)
  expect(await finalizeHandover(db, 'ceo-session', 'sale', 3)).toBe(false)
  expect(await binding.prepare('SELECT reference FROM sale_handover_completions').first())
    .toEqual({ reference: 'HND-2026-000001' })
  await expect(binding.prepare("UPDATE sale_payments SET amount_minor = 1 WHERE id = 'final'").run())
    .rejects.toThrow(/Completed handover blocks payment changes/)
}, 30_000)
