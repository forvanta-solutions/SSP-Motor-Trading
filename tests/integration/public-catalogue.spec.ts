import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { listPublicCatalogue } from '../../server/services/public/catalogue-list'
import { readPublicVehicle } from '../../server/services/public/catalogue-detail'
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
  ])
  const db = drizzle(binding)
  const first = await listPublicCatalogue(db, 1, '')
  expect(first.vehicles).toHaveLength(12)
  expect(first.hasNextPage).toBe(true)
  expect(first.vehicles.map(vehicle => vehicle.reference)).not.toContain('VEH-2026-000015')
  expect(first.vehicles.find(vehicle => vehicle.reference === 'VEH-2026-000014')?.availability).toBe('reserved')
  expect(first.vehicles.find(vehicle => vehicle.reference === 'VEH-2026-000003')?.availability).toBe('coming_soon')
  expect(Object.keys(first.vehicles[0] ?? {})).not.toContain('internalVideoUrl')
  expect(Object.keys(first.vehicles[0] ?? {})).not.toContain('id')
  const second = await listPublicCatalogue(db, 2, '')
  expect(second.vehicles).toHaveLength(2)
  expect(second.hasNextPage).toBe(false)
  expect(await listPublicCatalogue(db, 1, 'Model 14')).toMatchObject({
    vehicles: [{ reference: 'VEH-2026-000014', availability: 'reserved' }],
  })
  expect((await listPublicCatalogue(db, 1, '%')).vehicles).toHaveLength(0)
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
}, 45_000)
