import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { createPublicImportRequest } from '../../server/services/enquiries/create-public-import-request'
import { publicImportRequestSchema } from '../../shared/validation/public-import-request'

it('records a public import request as an enquiry without creating an import order', async ({ onTestFinished }) => {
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
  const input = publicImportRequestSchema.parse({
    name: 'Synthetic Visitor', phone: '0771234567', email: '',
    vehicleRequirements: 'Synthetic hybrid vehicle, model year 2025',
    message: 'Please contact me about availability.',
    consent: true, turnstileToken: 'synthetic-verified-token',
  })
  expect(publicImportRequestSchema.safeParse({ ...input, consent: false }).success).toBe(false)
  expect(publicImportRequestSchema.safeParse({ ...input, vehicleRequirements: '' }).success).toBe(false)
  expect(publicImportRequestSchema.safeParse({ ...input, phone: '', email: '' }).success).toBe(false)
  const result = await createPublicImportRequest(drizzle(binding), input)
  expect(result.reference).toMatch(/^ENQ-\d{4}-000001$/)
  const saved = await binding.prepare(`SELECT enquiry.reference, enquiry.channel, enquiry.phone,
    enquiry.consent_at AS consentAt, request.vehicle_requirements AS vehicleRequirements
    FROM public_import_requests AS request JOIN enquiries AS enquiry ON enquiry.id = request.enquiry_id`)
    .first<{ reference: string, channel: string, phone: string, consentAt: number, vehicleRequirements: string }>()
  expect(saved).toMatchObject({
    reference: result.reference, channel: 'website', phone: '+94771234567',
    vehicleRequirements: 'Synthetic hybrid vehicle, model year 2025',
  })
  expect(saved?.consentAt).toBeGreaterThan(0)
  expect((await binding.prepare('SELECT COUNT(*) AS count FROM vehicle_imports').first<{ count: number }>())?.count)
    .toBe(0)
}, 45_000)
