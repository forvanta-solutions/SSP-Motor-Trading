import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { publishHandoverReviewNotifications } from '../../server/services/notifications/publish-handover-reviews'
import { publishHandoverFinalizationApprovalNotifications } from '../../server/services/notifications/publish-handover-finalization-approvals'
import { publishCeoApprovalNotifications } from '../../server/services/notifications/publish-ceo-approvals'
import { readNotifications } from '../../server/services/notifications/read-notifications'
import { updateNotification } from '../../server/services/notifications/update-notification'
import { countUnreadNotifications } from '../../server/services/notifications/count-unread-notifications'

it('sends a pending handover review request only to the active CEO and deduplicates retries', async ({ onTestFinished }) => {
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
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at)
      VALUES ('ceo', 'CEO', 'review-ceo', 'ceo@example.test', '1', 'ceo', 'hash', 1),
        ('manager', 'Manager', 'review-manager', 'manager@example.test', '2', 'manager', 'hash', 1),
        ('staff', 'Staff', 'review-staff', 'staff@example.test', '3', 'staff', 'hash', 1)`),
    binding.prepare(`INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number)
      VALUES ('customer', 'CUS-999998', 'Synthetic', '4', 'customer@example.test', 'passport', 'TEST')`),
    binding.prepare(`INSERT INTO vehicles (id, reference, branch_id, make, model)
      VALUES ('vehicle', 'VEH-2026-999998', 'branch', 'Synthetic', 'Vehicle')`),
    binding.prepare(`INSERT INTO vehicle_approved_prices (id, vehicle_id, vehicle_version, amount_minor, approved_by, approved_at, reason)
      VALUES ('price', 'vehicle', 1, 1000, 'ceo', 1, 'Synthetic')`),
    binding.prepare(`INSERT INTO sales (id, reference, customer_id, vehicle_id, approved_vehicle_price_id,
      selling_price_minor, down_payment_minor, final_settlement_source, created_by, created_by_role, created_at, expires_at)
      VALUES ('sale', 'SAL-2026-999998', 'customer', 'vehicle', 'price', 1000, 1000, 'customer', 'manager', 'manager', 1, ?)`)
      .bind(now + 60_000),
    binding.prepare("INSERT INTO sale_confirmations (sale_id, confirmed_by, confirmed_at) VALUES ('sale', 'ceo', 2)"),
    binding.prepare(`INSERT INTO sale_handovers (id, sale_id, branch_id, version, collector_name, collector_id,
      collector_phone, collector_relationship, mileage, checklist, saved_by, saved_at)
      VALUES ('handover', 'sale', 'branch', 1, 'Synthetic', 'TEST-ID', '5', '', 0, '{}', 'staff', ?)`)
      .bind(now - 100),
    binding.prepare(`INSERT INTO sale_handover_submissions (handover_id, handover_version, submitted_by, submitted_at)
      VALUES ('handover', 1, 'staff', ?)`)
      .bind(now - 50),
    binding.prepare(`INSERT INTO business_audit_events
      (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      VALUES ('event', 'handover', 'handover', 'submit_for_review', 'staff', ?, 1)`)
      .bind(now - 50),
  ])
  const db = drizzle(binding)
  expect(await publishHandoverReviewNotifications(db, now)).toBe(1)
  expect(await publishHandoverReviewNotifications(db, now)).toBe(0)
  expect((await readNotifications(db, 'manager', 1)).notifications).toHaveLength(0)
  expect((await readNotifications(db, 'staff', 1)).notifications).toHaveLength(0)
  const own = (await readNotifications(db, 'ceo', 1)).notifications
  expect(own).toHaveLength(1)
  expect(await countUnreadNotifications(db, 'ceo', 'ceo')).toBe(1)
  expect(await countUnreadNotifications(db, 'ceo', 'manager')).toBe(0)
  expect(own[0]).toMatchObject({ eventType: 'handover_review_requested', recordReference: 'SAL-2026-999998', recordId: 'sale' })
  const id = own[0]?.id ?? ''
  expect(await updateNotification(db, 'manager', id, 'archive', now)).toBe(false)
  expect(await updateNotification(db, 'ceo', id, 'read', now)).toBe(true)
  await binding.prepare(`INSERT INTO sale_handover_reviews
    (id, handover_id, handover_version, decision, reason, reviewed_by, reviewed_at)
    VALUES ('review', 'handover', 1, 'approve', 'Synthetic review', 'manager', ?)`)
    .bind(now).run()
  expect(await publishHandoverFinalizationApprovalNotifications(db, now)).toBe(1)
  expect(await publishHandoverFinalizationApprovalNotifications(db, now)).toBe(0)
  expect((await readNotifications(db, 'ceo', 1)).notifications).toHaveLength(2)
  expect((await readNotifications(db, 'manager', 1)).notifications).toHaveLength(0)
  await binding.prepare(`INSERT INTO sale_handover_finalization_approvals
    (id, handover_id, handover_version, manager_id, approved_by, approved_at)
    VALUES ('approval', 'handover', 1, 'manager', 'ceo', ?)`)
    .bind(now + 1).run()
  expect(await publishHandoverFinalizationApprovalNotifications(db, now + 2)).toBe(0)
  await binding.batch([
    binding.prepare(`INSERT INTO vehicle_price_proposals
      (id, vehicle_id, vehicle_version, amount_minor, proposed_by, proposed_at, reason)
      VALUES ('proposal', 'vehicle', 1, 1200, 'manager', ?, 'Synthetic proposal')`)
      .bind(now),
    binding.prepare(`INSERT INTO sales (id, reference, customer_id, vehicle_id, approved_vehicle_price_id,
      selling_price_minor, down_payment_minor, final_settlement_source, created_by, created_by_role, created_at, expires_at)
      VALUES ('manager-draft', 'SAL-2026-999996', 'customer', 'vehicle', 'price', 1000, 1000,
        'customer', 'manager', 'manager', ?, ?)`)
      .bind(now, now + 60_000),
  ])
  expect(await publishCeoApprovalNotifications(db, now)).toEqual({ prices: 1, saleDrafts: 1 })
  expect(await publishCeoApprovalNotifications(db, now)).toEqual({ prices: 0, saleDrafts: 0 })
  expect((await readNotifications(db, 'ceo', 1)).notifications.map(row => row.eventType)).toEqual(expect.arrayContaining([
    'vehicle_price_approval_needed', 'manager_sale_draft_approval_needed',
  ]))
  expect((await readNotifications(db, 'manager', 1)).notifications).toHaveLength(0)
  await binding.prepare("UPDATE users SET role = 'manager' WHERE id = 'ceo'").run()
  expect((await readNotifications(db, 'ceo', 1)).notifications).toHaveLength(0)
  expect(await updateNotification(db, 'ceo', id, 'archive', now)).toBe(false)
}, 45_000)
