import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { publishReservationReminders } from '../../server/services/notifications/publish-reservation-reminders'
import { readNotifications } from '../../server/services/notifications/read-notifications'
import { updateNotification } from '../../server/services/notifications/update-notification'
import { countUnreadNotifications } from '../../server/services/notifications/count-unread-notifications'

it('delivers one reminder to each active eligible user and limits reads and actions to its recipient', async ({ onTestFinished }) => {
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
      VALUES ('ceo', 'CEO', 'notify-ceo', 'ceo@example.test', '1', 'ceo', 'hash', 1, NULL),
        ('manager', 'Manager', 'notify-manager', 'manager@example.test', '2', 'manager', 'hash', 1, NULL),
        ('staff', 'Staff', 'notify-staff', 'staff@example.test', '3', 'staff', 'hash', 1, NULL),
        ('disabled', 'Disabled', 'notify-disabled', 'disabled@example.test', '4', 'staff', 'hash', 1, 2),
        ('rep', 'Rep', 'notify-rep', 'rep@example.test', '5', 'representative', 'hash', 1, NULL)`),
    binding.prepare(`INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number)
      VALUES ('customer', 'CUS-999999', 'Synthetic', '6', 'customer@example.test', 'passport', 'TEST')`),
    binding.prepare(`INSERT INTO vehicles (id, reference, branch_id, make, model)
      VALUES ('vehicle', 'VEH-2026-999999', 'branch', 'Synthetic', 'Vehicle')`),
    binding.prepare(`INSERT INTO reservations (id, reference, customer_id, vehicle_id, created_by, created_at, expires_at)
      VALUES ('reservation', 'RES-2026-999999', 'customer', 'vehicle', 'staff', ?, ?)`)
      .bind(now - 1000, now + 60_000),
    binding.prepare(`INSERT INTO vehicle_allocations (vehicle_id, owner_type, owner_id, acquired_at)
      VALUES ('vehicle', 'reservation', 'reservation', ?)`)
      .bind(now - 1000),
    binding.prepare(`INSERT INTO reservation_expiry_reminders (reservation_id, expires_at, queued_at)
      VALUES ('reservation', ?, ?)`)
      .bind(now + 60_000, now),
  ])
  const db = drizzle(binding)
  expect(await publishReservationReminders(db, now)).toBe(3)
  expect(await publishReservationReminders(db, now)).toBe(0)
  expect(await countUnreadNotifications(db, 'staff', 'staff')).toBe(1)
  expect(await countUnreadNotifications(db, 'rep', 'representative')).toBe(0)
  expect((await readNotifications(db, 'rep', 1)).notifications).toHaveLength(0)
  expect((await readNotifications(db, 'disabled', 1)).notifications).toHaveLength(0)
  const own = (await readNotifications(db, 'staff', 1)).notifications
  expect(own).toHaveLength(1)
  expect(own[0]).toMatchObject({ eventType: 'reservation_expiry_reminder', recordReference: 'RES-2026-999999', readAt: null })
  const id = own[0]?.id ?? ''
  expect(await updateNotification(db, 'manager', id, 'archive', now + 1)).toBe(false)
  expect(await updateNotification(db, 'staff', id, 'read', now + 1)).toBe(true)
  expect((await readNotifications(db, 'staff', 1)).notifications[0]?.readAt).toBe(now + 1)
  expect(await countUnreadNotifications(db, 'staff', 'staff')).toBe(0)
  expect(await updateNotification(db, 'staff', id, 'archive', now + 2)).toBe(true)
  expect((await readNotifications(db, 'staff', 1)).notifications).toHaveLength(0)
  expect(await publishReservationReminders(db, now + 3)).toBe(0)
  expect((await readNotifications(db, 'ceo', 1)).notifications).toHaveLength(1)
  await binding.prepare(`INSERT INTO notifications
    (id, recipient_id, event_type, event_key, record_id, created_at)
    VALUES ('orphan', 'staff', 'reservation_expiry_reminder', 'missing-record', 'missing', ?)`)
    .bind(now).run()
  expect((await readNotifications(db, 'staff', 1)).notifications).toHaveLength(0)
  expect(await countUnreadNotifications(db, 'staff', 'staff')).toBe(0)
  expect(await updateNotification(db, 'staff', 'orphan', 'read', now + 3)).toBe(false)
}, 45_000)
