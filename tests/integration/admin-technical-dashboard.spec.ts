import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { readAdminTechnicalDashboard } from '../../server/services/dashboards/admin-technical'
import { dashboardPeriodSchema } from '../../shared/validation/dashboard-period'

it('returns only aggregate account and session metrics with correct 30-day boundaries', async ({ onTestFinished }) => {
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
  const eightHours = 8 * 60 * 60 * 1000
  await binding.batch([
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at, disabled_at)
      VALUES ('admin', 'Synthetic Admin', 'dashboard-admin', 'admin@example.test', '0000000001', 'admin', 'hash', ?, NULL),
        ('manager', 'Synthetic Manager', 'dashboard-manager', 'manager@example.test', '0000000002', 'manager', 'hash', ?, NULL),
        ('staff', 'Synthetic Staff', 'dashboard-staff', 'staff@example.test', '0000000003', 'staff', NULL, NULL, NULL),
        ('disabled', 'Synthetic Representative', 'dashboard-rep', 'rep@example.test', '0000000004', 'representative', 'hash', ?, ?)`)
      .bind(now - 5 * day, now - 35 * day, now - 70 * day, now - day),
    binding.prepare(`INSERT INTO user_invitations (id, user_id, token_digest, created_at, expires_at)
      VALUES ('pending', 'staff', 'dashboard-pending', ?, ?)`)
      .bind(now - day, now + day),
    binding.prepare(`INSERT INTO user_sessions (id, user_id, token_digest, created_at, expires_at)
      VALUES ('active', 'admin', 'dashboard-active', ?, ?),
        ('expired', 'manager', 'dashboard-expired', ?, ?)`)
      .bind(now - day / 24, now - day / 24 + eightHours, now - day, now - day + eightHours),
  ])
  const result = await readAdminTechnicalDashboard(drizzle(binding), now)
  expect(result).toEqual({
    activeAccounts: 2, disabledAccounts: 1, pendingInvitations: 1, activeSessions: 1,
    activationComparison: { currentPeriod: 1, previousPeriod: 1 },
  })
  expect(JSON.stringify(result)).not.toMatch(/admin@example|Synthetic|token|customer|payment/i)
  expect(dashboardPeriodSchema.safeParse('14').success).toBe(false)
  expect(dashboardPeriodSchema.parse('7')).toBe(7)
  expect((await readAdminTechnicalDashboard(drizzle(binding), now, 7)).activationComparison)
    .toEqual({ currentPeriod: 1, previousPeriod: 0 })
  expect((await readAdminTechnicalDashboard(drizzle(binding), now, 90)).activationComparison)
    .toEqual({ currentPeriod: 3, previousPeriod: 0 })
}, 45_000)
