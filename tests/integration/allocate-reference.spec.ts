import { readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { businessReferenceCounters } from '../../database/schema/business-reference-counters'
import { allocateReference } from '../../server/services/references/allocate-reference'

let emulator: Miniflare | undefined
let db: ReturnType<typeof drizzle>

beforeAll(async () => {
  emulator = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: 'export default { fetch() { return new Response("test") } }',
    d1Databases: ['DB'],
  }))
  const binding = await emulator.getD1Database('DB')
  db = drizzle(binding)
  const migration = await readFile(new URL('../../database/migrations/0015_business_reference_counters.sql', import.meta.url), 'utf8')
  await binding.prepare(migration).run()
}, 30_000)

afterAll(async () => {
  await emulator?.dispose()
})

const beforeNewYear = Date.UTC(2026, 11, 31, 18, 29, 59, 999)
const newYear = beforeNewYear + 1

it('allocates distinct references for ten concurrent requests', async () => {
  const references = await Promise.all(Array.from({ length: 10 }, () => allocateReference(db, 'VEH', beforeNewYear)))
  expect(references.sort()).toEqual(Array.from({ length: 10 }, (_, index) =>
    `VEH-2026-${String(index + 1).padStart(6, '0')}`))
})

it('resets annual counters independently at Colombo midnight and keeps CUS continuous', async () => {
  expect(await allocateReference(db, 'PAY', beforeNewYear)).toBe('PAY-2026-000001')
  expect(await allocateReference(db, 'PAY', beforeNewYear)).toBe('PAY-2026-000002')
  expect(await allocateReference(db, 'SAL', beforeNewYear)).toBe('SAL-2026-000001')
  expect(await allocateReference(db, 'CUS', beforeNewYear)).toBe('CUS-000001')
  expect(await allocateReference(db, 'PAY', newYear)).toBe('PAY-2027-000001')
  expect(await allocateReference(db, 'CUS', newYear)).toBe('CUS-000002')
})

it('stops at the last six-digit number without wrapping', async () => {
  await db.insert(businessReferenceCounters).values({ prefix: 'REF', year: 2027, lastIssued: 999_998 })
  expect(await allocateReference(db, 'REF', newYear)).toBe('REF-2027-999999')
  await expect(allocateReference(db, 'REF', newYear)).rejects.toThrow('Business reference counter exhausted')
  await expect(allocateReference(db, 'REF', newYear)).rejects.toThrow('Business reference counter exhausted')
})
