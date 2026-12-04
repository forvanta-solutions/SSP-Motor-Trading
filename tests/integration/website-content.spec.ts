import { readdir, readFile } from 'node:fs/promises'
import { drizzle } from 'drizzle-orm/d1'
import { convertV4MiniflareOptions, Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { createHomeHeroRevision } from '../../server/services/website/create-home-hero-revision'
import { publishHomeHeroRevision } from '../../server/services/website/publish-home-hero-revision'
import { readHomeHeroEditor } from '../../server/services/website/read-home-hero-editor'
import { readPublishedHomeHero } from '../../server/services/website/read-published-home-hero'

it('keeps drafts private and preserves published home hero history', async ({ onTestFinished }) => {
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
  const first = await createHomeHeroRevision(db, 'ceo-session', {
    title: 'Synthetic title one', body: 'Synthetic description one',
  })
  const second = await createHomeHeroRevision(db, 'ceo-session', {
    title: 'Synthetic title two', body: 'Synthetic description two',
  })
  if (!first || !second) throw new Error('Expected two CEO revisions')
  expect(await createHomeHeroRevision(db, 'manager-session', {
    title: 'Manager title', body: 'Manager body',
  })).toBeNull()
  expect(await readPublishedHomeHero(db)).toBeNull()
  expect(await publishHomeHeroRevision(db, 'manager-session', first.id)).toBe(false)
  expect(await publishHomeHeroRevision(db, 'ceo-session', first.id)).toBe(true)
  expect(await readPublishedHomeHero(db)).toEqual({ title: 'Synthetic title one', body: 'Synthetic description one' })
  expect(await publishHomeHeroRevision(db, 'ceo-session', first.id)).toBe(false)
  expect(await publishHomeHeroRevision(db, 'ceo-session', second.id)).toBe(true)
  expect(await readPublishedHomeHero(db)).toEqual({ title: 'Synthetic title two', body: 'Synthetic description two' })
  expect(await publishHomeHeroRevision(db, 'ceo-session', first.id)).toBe(true)
  expect(await readPublishedHomeHero(db)).toEqual({ title: 'Synthetic title one', body: 'Synthetic description one' })
  expect(await readHomeHeroEditor(db, 1)).toMatchObject({
    publishedRevisionId: first.id, hasNextPage: false,
    revisions: [{ version: 2, title: 'Synthetic title two' }, { version: 1, title: 'Synthetic title one' }],
  })
}, 45_000)
