import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import {
  createLegalContentRevision, publishLegalContentRevision,
  readLegalContentEditor, readPublishedLegalContent,
} from '../../server/services/website/legal-content'
import { legalContentRevisionSchema } from '../../shared/validation/legal-content'

it('keeps legal drafts private and publishes only the CEO-selected revision for each page', async ({ onTestFinished }) => {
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
  const db = drizzle(binding)
  const now = Date.now()
  await binding.batch([
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at)
      VALUES ('ceo', 'Synthetic CEO', 'legal-ceo', 'legal-ceo@example.test', '0000000000', 'ceo', 'test', 1),
             ('manager', 'Synthetic Manager', 'legal-manager', 'legal-manager@example.test', '0000000000', 'manager', 'test', 1)`),
    binding.prepare(`INSERT INTO user_sessions (id, user_id, token_digest, created_at, expires_at, mfa_verified_at)
      VALUES ('ceo-session', 'ceo', 'legal-ceo-digest', ?, ?, ?),
             ('manager-session', 'manager', 'legal-manager-digest', ?, ?, NULL)`)
      .bind(now, now + 8 * 60 * 60 * 1000, now, now, now + 8 * 60 * 60 * 1000),
  ])
  expect(legalContentRevisionSchema.safeParse({ body: '' }).success).toBe(false)
  const first = await createLegalContentRevision(db, 'ceo-session', 'privacy', 'Synthetic approved privacy text v1')
  const second = await createLegalContentRevision(db, 'ceo-session', 'privacy', 'Synthetic approved privacy text v2')
  const terms = await createLegalContentRevision(db, 'ceo-session', 'terms', 'Synthetic approved terms text')
  if (!first || !second || !terms) throw new Error('Expected CEO drafts')
  expect(await createLegalContentRevision(db, 'manager-session', 'privacy', 'Manager draft')).toBeNull()
  expect(await readPublishedLegalContent(db, 'privacy')).toBeNull()
  expect(await readPublishedLegalContent(db, 'terms')).toBeNull()
  expect(await publishLegalContentRevision(db, 'manager-session', 'privacy', first.id)).toBe(false)
  expect(await publishLegalContentRevision(db, 'ceo-session', 'privacy', terms.id)).toBe(false)
  expect(await publishLegalContentRevision(db, 'ceo-session', 'privacy', first.id)).toBe(true)
  expect(await publishLegalContentRevision(db, 'ceo-session', 'privacy', first.id)).toBe(false)
  expect(await readPublishedLegalContent(db, 'privacy')).toMatchObject({
    version: 1, body: 'Synthetic approved privacy text v1',
  })
  expect(await publishLegalContentRevision(db, 'ceo-session', 'privacy', second.id)).toBe(true)
  expect(await readPublishedLegalContent(db, 'privacy')).toMatchObject({
    version: 2, body: 'Synthetic approved privacy text v2',
  })
  expect(await readPublishedLegalContent(db, 'terms')).toBeNull()
  expect(await readLegalContentEditor(db, 'privacy', 1)).toMatchObject({
    publishedRevisionId: second.id, revisions: [{ version: 2 }, { version: 1 }],
  })
  expect(await publishLegalContentRevision(db, 'ceo-session', 'terms', terms.id)).toBe(true)
  expect(await readPublishedLegalContent(db, 'terms')).toMatchObject({ version: 1 })
  expect((await binding.prepare('PRAGMA foreign_key_check').all()).results).toEqual([])
}, 45_000)
