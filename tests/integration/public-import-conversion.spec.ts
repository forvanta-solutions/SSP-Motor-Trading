import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { createCustomerImport } from '../../server/services/imports/create-customer-import'
import { createCustomerImportSchema } from '../../shared/validation/vehicle-import'

it('converts a linked request once with customer terms and preserves ordinary import creation', async ({ onTestFinished }) => {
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
  const customerId = '11111111-1111-4111-8111-111111111111'
  const enquiryId = '22222222-2222-4222-8222-222222222222'
  const now = Date.now()
  await binding.batch([
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at)
      VALUES ('ceo', 'Synthetic CEO', 'conversion-ceo', 'conversion-ceo@example.test', '0000000000', 'ceo', 'test', 1),
        ('manager', 'Synthetic Manager', 'conversion-manager', 'conversion-manager@example.test', '0000000001', 'manager', 'test', 1)`),
    binding.prepare(`INSERT INTO user_sessions (id, user_id, token_digest, created_at, expires_at, mfa_verified_at)
      VALUES ('ceo-session', 'ceo', 'conversion-ceo-digest', ?, ?, ?),
        ('manager-session', 'manager', 'conversion-manager-digest', ?, ?, NULL)`)
      .bind(now, now + 28_800_000, now, now, now + 28_800_000),
    binding.prepare(`INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number)
      VALUES (?, 'CUS-000001', 'Synthetic Customer', '+94771234567', 'customer@example.test', 'passport', 'TEST-CONVERSION')`)
      .bind(customerId),
    binding.prepare(`INSERT INTO enquiries (id, reference, channel, name, message, customer_id, created_at)
      VALUES (?, 'ENQ-2026-000001', 'website', 'Synthetic Visitor', 'Import request', ?, 1)`)
      .bind(enquiryId, customerId),
    binding.prepare(`INSERT INTO public_import_requests (enquiry_id, vehicle_requirements)
      VALUES (?, 'Synthetic vehicle requirements')`).bind(enquiryId),
  ])
  const db = drizzle(binding)
  const input = createCustomerImportSchema.parse({
    type: 'customer_specific', customerId, vehicleRequirements: 'Synthetic vehicle requirements',
    priceBasis: 'estimated', sellingPrice: '100.00', advance: '20.00', downPayment: '30.00',
    downPaymentTiming: 'Before shipment', finalSettlementSource: 'customer',
  })
  expect(await createCustomerImport(db, 'manager-session', input, enquiryId)).toBeNull()
  const attempts = await Promise.all([
    createCustomerImport(db, 'ceo-session', input, enquiryId),
    createCustomerImport(db, 'ceo-session', input, enquiryId),
  ])
  expect(attempts.filter(Boolean)).toHaveLength(1)
  expect(await createCustomerImport(db, 'ceo-session', input, enquiryId)).toBeNull()
  const conversions = await binding.prepare(`SELECT conversion.enquiry_id AS enquiryId,
    conversion.import_id AS importId, draft.reference, terms.customer_id AS customerId,
    terms.advance_minor AS advanceMinor, terms.down_payment_minor AS downPaymentMinor
    FROM public_import_request_conversions AS conversion
    JOIN vehicle_imports AS draft ON draft.id = conversion.import_id
    JOIN customer_import_terms AS terms ON terms.import_id = draft.id`).all()
  expect(conversions.results).toMatchObject([{
    enquiryId, customerId, advanceMinor: 2000, downPaymentMinor: 3000,
  }])
  const ordinary = await createCustomerImport(db, 'ceo-session', {
    ...input, vehicleRequirements: 'Separate ordinary import',
  })
  expect(ordinary?.reference).toMatch(/^IMP-\d{4}-\d{6}$/)
  expect((await binding.prepare('SELECT COUNT(*) AS count FROM vehicle_imports').first<{ count: number }>())?.count)
    .toBe(2)
}, 45_000)
