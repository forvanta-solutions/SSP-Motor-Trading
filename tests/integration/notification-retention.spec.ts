import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { deleteExpiredNotifications, notificationRetentionMs } from '../../server/services/notifications/delete-expired-notifications'
import { deleteExpiredAuthTokens } from '../../server/services/auth/delete-expired-auth-tokens'

it('retains notifications at the 90-day boundary and removes only older records', async ({ onTestFinished }) => {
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
  const now = Date.parse('2026-12-14T00:00:00Z')
  const cutoff = now - notificationRetentionMs
  await binding.batch([
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at)
      VALUES ('recipient', 'Synthetic Manager', 'retention-manager', 'retention@example.test', '0000000000', 'manager', 'hash', 1),
        ('boundary-user', 'Boundary Manager', 'retention-boundary', 'boundary@example.test', '0000000001', 'manager', 'hash', 1)`),
    binding.prepare(`INSERT INTO notifications (id, recipient_id, event_type, event_key, record_id, created_at)
      VALUES ('older', 'recipient', 'reservation_expiry_reminder', 'older', 'reservation', ?),
        ('boundary', 'recipient', 'reservation_expiry_reminder', 'boundary', 'reservation', ?),
        ('newer', 'recipient', 'reservation_expiry_reminder', 'newer', 'reservation', ?)`)
      .bind(cutoff - 1, cutoff, cutoff + 1),
  ])
  const db = drizzle(binding)
  expect(await deleteExpiredNotifications(db, now)).toBe(1)
  expect(await deleteExpiredNotifications(db, now)).toBe(0)
  const remaining = await binding.prepare('SELECT id FROM notifications ORDER BY id').all<{ id: string }>()
  expect(remaining.results.map(row => row.id)).toEqual(['boundary', 'newer'])
  await binding.batch([
    binding.prepare(`INSERT INTO password_reset_tokens (user_id, token_digest, created_at, expires_at)
      VALUES ('recipient', 'expired-reset-digest', ?, ?)`)
      .bind(now - 3_600_001, now - 1),
    binding.prepare(`INSERT INTO totp_enrollment_challenges (user_id, token_digest, created_at, expires_at)
      VALUES ('recipient', 'expired-challenge-digest', ?, ?)`)
      .bind(now - 1000, now - 1),
    binding.prepare(`INSERT INTO user_invitations (id, user_id, token_digest, created_at, expires_at)
      VALUES ('invitation', 'recipient', 'expired-invitation-digest', ?, ?)`)
      .bind(now - 1000, now - 1),
    binding.prepare(`INSERT INTO password_reset_tokens (user_id, token_digest, created_at, expires_at)
      VALUES ('boundary-user', 'boundary-reset-digest', ?, ?)`)
      .bind(now - 3_600_000, now),
    binding.prepare(`INSERT INTO totp_enrollment_challenges (user_id, token_digest, created_at, expires_at)
      VALUES ('boundary-user', 'boundary-challenge-digest', ?, ?)`)
      .bind(now - 1000, now),
  ])
  expect(await deleteExpiredAuthTokens(db, now)).toEqual({ passwordResets: 1, totpChallenges: 1 })
  expect(await deleteExpiredAuthTokens(db, now)).toEqual({ passwordResets: 0, totpChallenges: 0 })
  expect(await binding.prepare("SELECT user_id FROM password_reset_tokens WHERE user_id = 'boundary-user'").first()).not.toBeNull()
  expect(await binding.prepare("SELECT user_id FROM totp_enrollment_challenges WHERE user_id = 'boundary-user'").first()).not.toBeNull()
  expect(await binding.prepare("SELECT id FROM user_invitations WHERE id = 'invitation'").first()).not.toBeNull()
}, 45_000)
