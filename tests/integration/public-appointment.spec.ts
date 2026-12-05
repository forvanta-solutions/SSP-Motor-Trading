import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { createPublicAppointment } from '../../server/services/enquiries/create-public-appointment'
import { publicAppointmentSchema } from '../../shared/validation/public-appointment'

it('stores visit requests in the enquiry inbox without allocating a vehicle', async ({ onTestFinished }) => {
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
  await binding.batch([
    binding.prepare("INSERT INTO branches (id, name) VALUES ('branch', 'Synthetic branch')"),
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role)
      VALUES ('ceo', 'Synthetic CEO', 'visit-ceo', 'visit-ceo@example.test', '0000000000', 'ceo')`),
    binding.prepare(`INSERT INTO vehicles (id, reference, branch_id, make, model, published_at)
      VALUES ('public-vehicle', 'VEH-2026-000001', 'branch', 'Synthetic', 'Public', 1),
        ('private-vehicle', 'VEH-2026-000002', 'branch', 'Synthetic', 'Private', 1)`),
    binding.prepare(`INSERT INTO vehicle_approved_prices
      (id, vehicle_id, vehicle_version, amount_minor, approved_by, approved_at, reason)
      VALUES ('public-price', 'public-vehicle', 1, 100, 'ceo', 1, 'Synthetic approval'),
        ('private-price', 'private-vehicle', 1, 100, 'ceo', 1, 'Synthetic approval')`),
    binding.prepare(`INSERT INTO vehicle_imports
      (id, reference, type, status, vehicle_id, purchased_at, vehicle_requirements, created_by, created_at)
      VALUES ('private-import', 'IMP-2026-000001', 'customer_specific', 'purchased', 'private-vehicle', 1,
        'Synthetic requirements', 'ceo', 1)`),
  ])
  const db = drizzle(binding)
  const preferredAt = new Date(Date.now() + 86_400_000).toISOString()
  const showroom = publicAppointmentSchema.parse({
    kind: 'showroom', name: 'Synthetic visitor', phone: '0771234567', email: '', preferredAt,
    notes: 'Synthetic note', consent: true, turnstileToken: 'synthetic-token',
  })
  expect(publicAppointmentSchema.safeParse({ ...showroom, preferredAt: '2000-01-01T00:00:00Z' }).success).toBe(false)
  expect(publicAppointmentSchema.safeParse({ ...showroom, consent: false }).success).toBe(false)
  expect(publicAppointmentSchema.safeParse({ ...showroom, kind: 'test_drive' }).success).toBe(false)
  const first = await createPublicAppointment(db, showroom)
  expect(first?.reference).toMatch(/^ENQ-\d{4}-000001$/)
  const drive = publicAppointmentSchema.parse({
    ...showroom, kind: 'test_drive', vehicleReference: 'VEH-2026-000001',
  })
  expect(await createPublicAppointment(db, { ...drive, vehicleReference: 'VEH-2026-000002' })).toBeNull()
  const second = await createPublicAppointment(db, drive)
  expect(second?.reference).toMatch(/^ENQ-\d{4}-000002$/)
  const records = await binding.prepare(`SELECT enquiry.reference, enquiry.channel, enquiry.consent_at AS consentAt,
    appointment.kind, appointment.vehicle_id AS vehicleId, appointment.preferred_at AS preferredAt
    FROM appointment_requests AS appointment JOIN enquiries AS enquiry ON enquiry.id = appointment.enquiry_id
    ORDER BY enquiry.reference`).all<{
      reference: string, channel: string, consentAt: number, kind: string, vehicleId: string | null, preferredAt: number
    }>()
  expect(records.results).toHaveLength(2)
  expect(records.results[0]).toMatchObject({ kind: 'showroom', vehicleId: null, channel: 'website' })
  expect(records.results[1]).toMatchObject({ kind: 'test_drive', vehicleId: 'public-vehicle', channel: 'website' })
  expect(records.results[0]?.consentAt).toBeGreaterThan(0)
  expect(records.results[0]?.preferredAt).toBe(Date.parse(preferredAt))
  expect((await binding.prepare('SELECT COUNT(*) AS count FROM vehicle_allocations').first<{ count: number }>())?.count).toBe(0)
}, 45_000)
