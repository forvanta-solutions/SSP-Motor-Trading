import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { sendAppointmentConfirmation } from '../../server/services/enquiries/send-appointment-confirmation'
import { readAppointmentEmailDelivery } from '../../server/services/notifications/read-appointment-email-delivery'
import { authorizeAppointmentEmailRetry } from '../../server/services/enquiries/authorize-appointment-email-retry'

it('sends only on manual claim and prevents duplicate or uncertain retries', async ({ onTestFinished }) => {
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
      VALUES ('ceo', 'Synthetic CEO', 'mail-ceo', 'mail-ceo@example.test', '0000000000', 'ceo', 'test', 1),
        ('admin', 'Synthetic Admin', 'mail-admin', 'mail-admin@example.test', '0000000001', 'admin', 'test', 1)`),
    binding.prepare(`INSERT INTO user_sessions (id, user_id, token_digest, created_at, expires_at, mfa_verified_at)
      VALUES ('ceo-session', 'ceo', 'mail-ceo-digest', ?, ?, ?),
        ('admin-session', 'admin', 'mail-admin-digest', ?, ?, ?)`)
      .bind(now, now + 28_800_000, now, now, now + 28_800_000, now),
    binding.prepare(`INSERT INTO enquiries (id, reference, channel, name, email, message, created_at)
      VALUES ('enquiry', 'ENQ-2026-000001', 'website', 'Synthetic Visitor', 'visitor@example.test', 'Visit request', 1)`),
    binding.prepare(`INSERT INTO appointment_requests (enquiry_id, kind, preferred_at)
      VALUES ('enquiry', 'showroom', ?)`)
      .bind(now + 86_400_000),
    binding.prepare(`INSERT INTO appointment_decisions
      (id, enquiry_id, version, decision, scheduled_at, decided_by, decided_at)
      VALUES ('decision-1', 'enquiry', 1, 'confirm', ?, 'ceo', 2)`)
      .bind(now + 86_400_000),
  ])
  const db = drizzle(binding)
  const config = { apiKey: 'synthetic-api-key', senderEmail: 'sender@example.test' }
  let calls = 0
  const accepted: typeof fetch = async () => {
    calls++
    return new Response(JSON.stringify({ messageId: 'synthetic-provider-id' }), { status: 201 })
  }
  expect(await sendAppointmentConfirmation(db, 'admin-session', 'enquiry', 'decision-1', config, accepted)).toBeNull()
  const attempts = await Promise.all([
    sendAppointmentConfirmation(db, 'ceo-session', 'enquiry', 'decision-1', config, accepted),
    sendAppointmentConfirmation(db, 'ceo-session', 'enquiry', 'decision-1', config, accepted),
  ])
  expect(attempts.filter(Boolean)).toEqual([{ emailStatus: 'accepted' }])
  expect(calls).toBe(1)
  expect(await sendAppointmentConfirmation(db, 'ceo-session', 'enquiry', 'decision-1', config, accepted)).toBeNull()
  expect(await binding.prepare(`SELECT status, provider_message_id AS messageId FROM appointment_email_attempts
    WHERE decision_id = 'decision-1'`).first()).toEqual({ status: 'accepted', messageId: 'synthetic-provider-id' })

  await binding.prepare(`INSERT INTO appointment_decisions
    (id, enquiry_id, version, decision, scheduled_at, decided_by, decided_at)
    VALUES ('decision-2', 'enquiry', 2, 'confirm', ?, 'ceo', 3)`)
    .bind(now + 172_800_000).run()
  expect(await sendAppointmentConfirmation(db, 'ceo-session', 'enquiry', 'decision-1', config, accepted)).toBeNull()
  const failed: typeof fetch = async () => { throw new Error('Synthetic timeout') }
  expect(await sendAppointmentConfirmation(db, 'ceo-session', 'enquiry', 'decision-2', config, failed))
    .toEqual({ emailStatus: 'uncertain' })
  expect(await sendAppointmentConfirmation(db, 'ceo-session', 'enquiry', 'decision-2', config, accepted)).toBeNull()
  expect(calls).toBe(1)
  expect(await binding.prepare(`SELECT status FROM appointment_email_attempts
    WHERE decision_id = 'decision-2'`).first()).toEqual({ status: 'uncertain' })
  const technical = await readAppointmentEmailDelivery(db, 1, 'all')
  expect(technical.attempts).toHaveLength(2)
  expect(technical.attempts.map(attempt => attempt.status).sort()).toEqual(['accepted', 'uncertain'])
  expect((await readAppointmentEmailDelivery(db, 1, 'uncertain')).attempts).toHaveLength(1)
  expect(JSON.stringify(technical)).not.toMatch(/visitor@example|Synthetic Visitor|ENQ-2026|decision-1|decision-2/)
  const uncertain = technical.attempts.find(attempt => attempt.status === 'uncertain')
  if (!uncertain) throw new Error('Expected an uncertain attempt')
  const reconciliation = {
    confirmedNotAccepted: true as const,
    reason: 'Brevo confirmed no acceptance',
    providerEvidenceReference: 'SYNTHETIC-BREVO-CASE',
  }
  expect(await authorizeAppointmentEmailRetry(db, 'ceo-session', uncertain.id, reconciliation)).toBe(false)
  expect(await authorizeAppointmentEmailRetry(db, 'admin-session', uncertain.id, reconciliation)).toBe(true)
  expect(await authorizeAppointmentEmailRetry(db, 'admin-session', uncertain.id, reconciliation)).toBe(false)
  expect(await sendAppointmentConfirmation(db, 'ceo-session', 'enquiry', 'decision-2', config, accepted))
    .toEqual({ emailStatus: 'accepted' })
  expect(await sendAppointmentConfirmation(db, 'ceo-session', 'enquiry', 'decision-2', config, accepted)).toBeNull()
  const history = await binding.prepare(`SELECT attempt_number AS attemptNumber, status
    FROM appointment_email_attempts WHERE decision_id = 'decision-2' ORDER BY attempt_number`).all()
  expect(history.results).toEqual([
    { attemptNumber: 1, status: 'uncertain' }, { attemptNumber: 2, status: 'accepted' },
  ])
}, 45_000)
