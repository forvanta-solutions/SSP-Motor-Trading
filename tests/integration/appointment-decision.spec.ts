import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { recordAppointmentDecision } from '../../server/services/enquiries/record-appointment-decision'
import { appointmentDecisionSchema } from '../../shared/validation/appointment-decision'

it('records one guarded concurrent decision and preserves appointment history', async ({ onTestFinished }) => {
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
  await binding.batch([
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at)
      VALUES ('ceo', 'Synthetic CEO', 'decision-ceo', 'decision-ceo@example.test', '0000000000', 'ceo', 'test', 1),
        ('manager', 'Synthetic Manager', 'decision-manager', 'decision-manager@example.test', '0000000001', 'manager', 'test', 1),
        ('admin', 'Synthetic Admin', 'decision-admin', 'decision-admin@example.test', '0000000002', 'admin', 'test', 1)`),
    binding.prepare(`INSERT INTO user_sessions (id, user_id, token_digest, created_at, expires_at, mfa_verified_at)
      VALUES ('ceo-session', 'ceo', 'decision-ceo-digest', ?, ?, ?),
        ('manager-session', 'manager', 'decision-manager-digest', ?, ?, NULL),
        ('admin-session', 'admin', 'decision-admin-digest', ?, ?, ?)`)
      .bind(now, now + 28_800_000, now, now, now + 28_800_000, now, now + 28_800_000, now),
    binding.prepare(`INSERT INTO enquiries (id, reference, channel, name, message, created_at)
      VALUES ('enquiry', 'ENQ-2026-000001', 'website', 'Synthetic Visitor', 'Visit request', 1)`),
    binding.prepare(`INSERT INTO appointment_requests (enquiry_id, kind, preferred_at)
      VALUES ('enquiry', 'showroom', ?)`)
      .bind(now + 86_400_000),
  ])
  const db = drizzle(binding)
  const scheduledAt = new Date(now + 86_400_000).toISOString()
  const confirm = appointmentDecisionSchema.parse({
    version: 0, decision: 'confirm', scheduledAt, reason: null,
  })
  expect(appointmentDecisionSchema.safeParse({ ...confirm, decision: 'reject' }).success).toBe(false)
  expect(await recordAppointmentDecision(db, 'admin-session', 'enquiry', confirm)).toBeNull()
  const attempts = await Promise.all([
    recordAppointmentDecision(db, 'ceo-session', 'enquiry', confirm),
    recordAppointmentDecision(db, 'manager-session', 'enquiry', confirm),
  ])
  expect(attempts.filter(Boolean)).toHaveLength(1)
  expect(await recordAppointmentDecision(db, 'ceo-session', 'enquiry', confirm)).toBeNull()
  const reschedule = appointmentDecisionSchema.parse({
    version: 1, decision: 'reschedule', scheduledAt: new Date(now + 172_800_000).toISOString(),
    reason: 'Synthetic timing change',
  })
  expect(await recordAppointmentDecision(db, 'manager-session', 'enquiry', reschedule))
    .toEqual({ version: 2, decision: 'reschedule' })
  const history = await binding.prepare(`SELECT version, decision, reason FROM appointment_decisions
    WHERE enquiry_id = 'enquiry' ORDER BY version`).all()
  expect(history.results).toMatchObject([
    { version: 1, decision: 'confirm' },
    { version: 2, decision: 'reschedule', reason: 'Synthetic timing change' },
  ])
  const audit = await binding.prepare(`SELECT resulting_version AS version FROM business_audit_events
    WHERE entity_type = 'appointment' ORDER BY resulting_version`).all()
  expect(audit.results).toEqual([{ version: 1 }, { version: 2 }])
}, 45_000)
