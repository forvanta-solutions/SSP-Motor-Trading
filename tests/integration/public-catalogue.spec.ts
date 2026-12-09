import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { listPublicCatalogue } from '../../server/services/public/catalogue-list'
import type { CatalogueFilters } from '../../server/services/public/catalogue-list'
import { readPublicVehicle } from '../../server/services/public/catalogue-detail'
import { readDashboardFinancialTotals } from '../../server/services/dashboards/financial-totals'
import { readPublicPhotoKeys } from '../../server/services/public/catalogue-photo'

it('paginates published stock and excludes private or unapproved vehicles', async ({ onTestFinished }) => {
  const emulator = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: 'export default { fetch() { return new Response("test") } }',
    d1Databases: ['DB'],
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
      VALUES ('ceo', 'Synthetic CEO', 'catalogue-ceo', 'catalogue-ceo@example.test', '0000000000', 'ceo')`),
  ])
  const inserts = []
  for (let index = 1; index <= 18; index++) {
    const id = `vehicle-${index}`
    inserts.push(binding.prepare(`INSERT INTO vehicles
      (id, reference, branch_id, make, model, listing_title, listing_description,
        branch_arrived_at, published_at, availability_restriction, internal_video_url)
      VALUES (?, ?, 'branch', 'Synthetic', ?, ?, 'Public description', ?, ?, ?, 'https://internal.example.test/video')`)
      .bind(id, `VEH-2026-${String(index).padStart(6, '0')}`, `Model ${index}`,
        `Synthetic Model ${index}`, index === 3 ? null : 1, index === 16 ? null : index,
        index === 17 ? 'archived' : null))
    if (index !== 18) {
      inserts.push(binding.prepare(`INSERT INTO vehicle_approved_prices
        (id, vehicle_id, vehicle_version, amount_minor, approved_by, approved_at, reason)
        VALUES (?, ?, 1, 12345600, 'ceo', 1, 'Synthetic approval')`).bind(`price-${index}`, id))
    }
  }
  await binding.batch(inserts)
  await binding.batch([
    binding.prepare(`INSERT INTO vehicle_imports
      (id, reference, type, status, vehicle_id, purchased_at, vehicle_requirements, created_by, created_at)
      VALUES ('private-import', 'IMP-2026-000001', 'customer_specific', 'purchased', 'vehicle-15', 1,
        'Synthetic requirements', 'ceo', 1)`),
    binding.prepare(`INSERT INTO vehicle_allocations (vehicle_id, owner_type, owner_id, acquired_at)
      VALUES ('vehicle-14', 'reservation', 'synthetic-reservation', 1)`),
    binding.prepare(`INSERT INTO vehicle_photos (id, vehicle_id, position, image_object_key, thumbnail_object_key)
      VALUES ('11111111-1111-4111-8111-111111111111', 'vehicle-14', 1, 'private/image-14', 'private/thumb-14'),
        ('22222222-2222-4222-8222-222222222222', 'vehicle-15', 1, 'private/image-15', 'private/thumb-15')`),
    binding.prepare(`INSERT INTO customers (id, reference, name, phone, email, identity_type, identity_number)
      VALUES ('customer', 'CUS-000001', 'Synthetic customer', '0000000001', 'catalogue-customer@example.test', 'passport', 'TEST-CATALOGUE')`),
    binding.prepare(`INSERT INTO sales (id, reference, customer_id, vehicle_id, approved_vehicle_price_id,
      selling_price_minor, down_payment_minor, final_settlement_source, created_by, created_by_role, created_at, expires_at)
      VALUES ('sale', 'SAL-2026-000001', 'customer', 'vehicle-13', 'price-13',
        12345600, 10000000, 'customer', 'ceo', 'ceo', 1, ?)`)
      .bind(Date.now() + 86_400_000),
    binding.prepare(`INSERT INTO vehicle_allocations (vehicle_id, owner_type, owner_id, acquired_at)
      VALUES ('vehicle-13', 'sale', 'sale', 1)`),
    binding.prepare(`INSERT INTO sale_confirmations (sale_id, confirmed_by, confirmed_at)
      VALUES ('sale', 'ceo', 2)`),
    binding.prepare(`INSERT INTO sale_payments (id, reference, sale_id, stage, payer, method, status,
      amount_minor, paid_at, recorded_by, recorded_at)
      VALUES ('down', 'PAY-2026-000001', 'sale', 'down_payment', 'customer', 'cash', 'verified',
        10000000, 3, 'ceo', 3),
      ('final', 'PAY-2026-000002', 'sale', 'final_balance', 'customer', 'cash', 'verified',
        2345600, 3, 'ceo', 3)`),
  ])
  const db = drizzle(binding)
  const emptyFilters: CatalogueFilters = { search: '', make: '', fuelType: '', transmission: '' }
  const first = await listPublicCatalogue(db, 1, emptyFilters)
  expect(first.vehicles).toHaveLength(12)
  expect(first.hasNextPage).toBe(true)
  expect(first.vehicles.map(vehicle => vehicle.reference)).not.toContain('VEH-2026-000015')
  expect(first.vehicles.find(vehicle => vehicle.reference === 'VEH-2026-000014')?.availability).toBe('reserved')
  expect(first.vehicles.find(vehicle => vehicle.reference === 'VEH-2026-000013')?.availability).toBe('sold')
  expect(first.vehicles.find(vehicle => vehicle.reference === 'VEH-2026-000003')?.availability).toBe('coming_soon')
  expect(Object.keys(first.vehicles[0] ?? {})).not.toContain('internalVideoUrl')
  expect(Object.keys(first.vehicles[0] ?? {})).not.toContain('id')
  const second = await listPublicCatalogue(db, 2, emptyFilters)
  expect(second.vehicles).toHaveLength(2)
  expect(second.hasNextPage).toBe(false)
  expect(await listPublicCatalogue(db, 1, { ...emptyFilters, search: 'Model 14' })).toMatchObject({
    vehicles: [{ reference: 'VEH-2026-000014', availability: 'reserved' }],
  })
  expect((await listPublicCatalogue(db, 1, { ...emptyFilters, search: '%' })).vehicles).toHaveLength(0)
  expect((await listPublicCatalogue(db, 1, { ...emptyFilters, make: 'Unknown' })).vehicles).toHaveLength(0)
  expect((await listPublicCatalogue(db, 1, { ...emptyFilters, minYear: 2026 })).vehicles).toHaveLength(0)
  const publicDetail = await readPublicVehicle(db, 'VEH-2026-000014')
  expect(publicDetail).toMatchObject({
    reference: 'VEH-2026-000014', photoIds: ['11111111-1111-4111-8111-111111111111'],
  })
  expect(Object.keys(publicDetail ?? {})).not.toContain('internalVideoUrl')
  expect(await readPublicVehicle(db, 'VEH-2026-000015')).toBeNull()
  expect(await readPublicVehicle(db, 'VEH-2026-000016')).toBeNull()
  expect(await readPublicPhotoKeys(db, 'VEH-2026-000015', '22222222-2222-4222-8222-222222222222')).toBeNull()
  expect(await readPublicPhotoKeys(db, 'VEH-2026-000014', '11111111-1111-4111-8111-111111111111')).toEqual({
    imageKey: 'private/image-14', thumbnailKey: 'private/thumb-14',
  })
  expect(await readPublicVehicle(db, 'VEH-2026-000013')).toMatchObject({ availability: 'sold' })
  const dashboardNow = Date.parse('2026-12-14T12:00:00+05:30')
  expect(await readDashboardFinancialTotals(db, dashboardNow)).toEqual({
    verifiedReceiptsMinor: '12345600', outstandingMinor: '0', creditMinor: '0', overdueMinor: '0', unsettledSales: 0, overdueSales: 0,
  })
  await binding.prepare("UPDATE sale_payments SET status = 'rejected' WHERE id = 'final'").run()
  expect(await readDashboardFinancialTotals(db, dashboardNow)).toMatchObject({
    outstandingMinor: '2345600', overdueMinor: '0', overdueSales: 0,
  })
  await binding.prepare(`INSERT INTO sale_agreements
    (id, sale_id, sale_version, upload_version, object_key, size_bytes, signed_at, final_balance_due_date, submitted_by, submitted_at)
    VALUES ('agreement', 'sale', 1, 1, 'synthetic-agreement.pdf', 100, 1, '2026-12-01', 'ceo', 2)`).run()
  expect(await readDashboardFinancialTotals(db, dashboardNow)).toEqual({
    verifiedReceiptsMinor: '10000000', outstandingMinor: '2345600', creditMinor: '0', overdueMinor: '2345600', unsettledSales: 1, overdueSales: 1,
  })
  await binding.prepare("UPDATE sale_agreements SET final_balance_due_date = '2026-12-14' WHERE id = 'agreement'").run()
  expect(await readDashboardFinancialTotals(db, dashboardNow)).toMatchObject({ overdueMinor: '0', overdueSales: 0 })
  expect(await readDashboardFinancialTotals(db, Date.parse('2026-12-15T00:00:00+05:30'))).toMatchObject({
    overdueMinor: '2345600', overdueSales: 1,
  })
  await binding.prepare("UPDATE sale_agreements SET final_balance_due_date = '2026-12-01' WHERE id = 'agreement'").run()
  expect((await listPublicCatalogue(db, 1, emptyFilters)).vehicles
    .find(vehicle => vehicle.reference === 'VEH-2026-000013')?.availability).toBe('unavailable')
  await binding.prepare(`INSERT INTO payment_corrections (id, sale_payment_id, kind, amount_delta_minor,
    reason, evidence_object_key, authorized_by, authorized_at)
    VALUES ('correction', 'down', 'reversal', -1000000, 'Synthetic reversal',
      'synthetic-dashboard-correction.pdf', 'ceo', 4)`).run()
  expect(await readDashboardFinancialTotals(db, dashboardNow)).toEqual({
    verifiedReceiptsMinor: '9000000', outstandingMinor: '3345600', creditMinor: '0', overdueMinor: '3345600', unsettledSales: 1, overdueSales: 1,
  })
  await binding.prepare(`INSERT INTO sale_cancellation_authorizations
    (sale_id, reason, authorized_by, authorized_at)
    VALUES ('sale', 'Synthetic cancellation pending settlement', 'ceo', 5)`).run()
  expect(await readDashboardFinancialTotals(db, dashboardNow)).toEqual({
    verifiedReceiptsMinor: '9000000', outstandingMinor: '3345600', creditMinor: '0', overdueMinor: '3345600', unsettledSales: 1, overdueSales: 1,
  })
  await binding.prepare("UPDATE sales SET status = 'cancelled' WHERE id = 'sale'").run()
  expect(await readDashboardFinancialTotals(db, dashboardNow)).toEqual({
    verifiedReceiptsMinor: '0', outstandingMinor: '0', creditMinor: '0', overdueMinor: '0', unsettledSales: 0, overdueSales: 0,
  })
}, 45_000)
