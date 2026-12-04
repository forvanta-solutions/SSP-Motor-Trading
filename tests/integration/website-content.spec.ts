import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { createHomeSectionRevision, publishHomeSectionRevision, readHomeSectionEditor, readPublishedHomeSection } from '../../server/services/website/home-section-content'

it('keeps drafts private and publishes each home section independently', async ({ onTestFinished }) => {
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
    const statements = migration.split('--> statement-breakpoint').map(value => value.trim()).filter(Boolean)
    await binding.batch(statements.map(statement => binding.prepare(statement)))
  }
  const db = drizzle(binding)
  const now = Date.now()
  await binding.batch([
    binding.prepare(`INSERT INTO users (id, name, username, email, phone, role, password_hash, activated_at)
      VALUES ('ceo', 'Synthetic CEO', 'site-ceo', 'site-ceo@example.test', '0000000000', 'ceo', 'test', 1),
      ('manager', 'Synthetic Manager', 'site-manager', 'site-manager@example.test', '0000000000', 'manager', 'test', 1)`),
    binding.prepare(`INSERT INTO user_sessions (id, user_id, token_digest, created_at, expires_at, mfa_verified_at)
      VALUES ('ceo-session', 'ceo', 'site-ceo-digest', ?, ?, ?),
      ('manager-session', 'manager', 'site-manager-digest', ?, ?, NULL)`)
      .bind(now, now + 8 * 60 * 60 * 1000, now, now, now + 8 * 60 * 60 * 1000),
  ])
  const first = await createHomeSectionRevision(db, 'ceo-session', 'hero', {
    title: 'Synthetic title one', body: 'Synthetic description one',
  })
  const second = await createHomeSectionRevision(db, 'ceo-session', 'hero', {
    title: 'Synthetic title two', body: 'Synthetic description two',
  })
  if (!first || !second) throw new Error('Expected two CEO revisions')
  expect(await createHomeSectionRevision(db, 'manager-session', 'hero', {
    title: 'Manager title', body: 'Manager body',
  })).toBeNull()
  expect(await readPublishedHomeSection(db, 'hero')).toBeNull()
  expect(await publishHomeSectionRevision(db, 'manager-session', 'hero', first.id)).toBe(false)
  expect(await publishHomeSectionRevision(db, 'ceo-session', 'hero', first.id)).toBe(true)
  expect(await readPublishedHomeSection(db, 'hero')).toEqual({ title: 'Synthetic title one', body: 'Synthetic description one' })
  expect(await publishHomeSectionRevision(db, 'ceo-session', 'hero', first.id)).toBe(false)
  expect(await publishHomeSectionRevision(db, 'ceo-session', 'hero', second.id)).toBe(true)
  expect(await readPublishedHomeSection(db, 'hero')).toEqual({ title: 'Synthetic title two', body: 'Synthetic description two' })
  expect(await publishHomeSectionRevision(db, 'ceo-session', 'hero', first.id)).toBe(true)
  expect(await readPublishedHomeSection(db, 'hero')).toEqual({ title: 'Synthetic title one', body: 'Synthetic description one' })
  expect(await readHomeSectionEditor(db, 'hero', 1)).toMatchObject({
    publishedRevisionId: first.id, hasNextPage: false,
    revisions: [{ version: 2, title: 'Synthetic title two' }, { version: 1, title: 'Synthetic title one' }],
  })
  const approach = await createHomeSectionRevision(db, 'ceo-session', 'approach', {
    title: 'Synthetic approach', body: 'Synthetic approach description',
  })
  if (!approach) throw new Error('Expected an approach revision')
  expect(await readPublishedHomeSection(db, 'approach')).toBeNull()
  expect(await publishHomeSectionRevision(db, 'ceo-session', 'hero', approach.id)).toBe(false)
  expect(await publishHomeSectionRevision(db, 'ceo-session', 'approach', first.id)).toBe(false)
  expect(await publishHomeSectionRevision(db, 'manager-session', 'approach', approach.id)).toBe(false)
  expect(await publishHomeSectionRevision(db, 'ceo-session', 'approach', approach.id)).toBe(true)
  expect(await readPublishedHomeSection(db, 'approach')).toEqual({
    title: 'Synthetic approach', body: 'Synthetic approach description',
  })
  expect(await readPublishedHomeSection(db, 'hero')).toEqual({
    title: 'Synthetic title one', body: 'Synthetic description one',
  })
  expect(await readHomeSectionEditor(db, 'approach', 1)).toMatchObject({
    publishedRevisionId: approach.id, revisions: [{ version: 1, title: 'Synthetic approach' }],
  })
}, 45_000)
