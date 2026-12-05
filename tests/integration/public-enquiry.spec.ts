import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { createPublicEnquiry } from '../../server/services/enquiries/create-public-enquiry'
import { publicEnquirySchema } from '../../shared/validation/public-enquiry'

it('records consent and a website reference while rejecting a private vehicle link', async ({ onTestFinished }) => {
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
      VALUES ('ceo', 'Synthetic CEO', 'enquiry-ceo', 'enquiry-ceo@example.test', '0000000000', 'ceo')`),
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
  const input = publicEnquirySchema.parse({
    name: 'Synthetic visitor', phone: '0771234567', email: '', message: 'Please contact me.',
    consent: true, turnstileToken: 'synthetic-verified-token', vehicleReference: 'VEH-2026-000001',
  })
  expect(publicEnquirySchema.safeParse({ ...input, consent: false }).success).toBe(false)
  expect(publicEnquirySchema.safeParse({ ...input, phone: '', email: '' }).success).toBe(false)
  expect(await createPublicEnquiry(db, { ...input, vehicleReference: 'VEH-2026-000002' })).toBeNull()
  const result = await createPublicEnquiry(db, input)
  expect(result?.reference).toMatch(/^ENQ-\d{4}-000001$/)
  const saved = await binding.prepare(`SELECT reference, channel, phone, vehicle_id AS vehicleId,
    consent_at AS consentAt FROM enquiries`).first<{
      reference: string, channel: string, phone: string, vehicleId: string, consentAt: number
    }>()
  expect(saved).toMatchObject({
    reference: result?.reference, channel: 'website', phone: '+94771234567', vehicleId: 'public-vehicle',
  })
  expect(saved?.consentAt).toBeGreaterThan(0)
}, 45_000)
