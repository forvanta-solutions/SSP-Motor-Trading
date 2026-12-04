import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { homeSectionKeySchema, homeHeroRevisionSchema } from '../../../shared/validation/website-content'

type Database = ReturnType<typeof drizzle>
type SectionKey = z.output<typeof homeSectionKeySchema>
type RevisionInput = z.output<typeof homeHeroRevisionSchema>

export async function createHomeSectionRevision(db: Database, sessionId: string, section: SectionKey, input: RevisionInput) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO website_content_revisions
        (id, page_key, section_key, version, title, body, created_by, created_at)
      SELECT ?, 'home', ?,
        COALESCE((SELECT MAX(version) FROM website_content_revisions
          WHERE page_key = 'home' AND section_key = ?), 0) + 1,
        ?, ?, actor.id, ?
      FROM user_sessions AS session JOIN users AS actor ON actor.id = session.user_id
      WHERE session.id = ? AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL
        AND actor.disabled_at IS NULL AND session.mfa_verified_at IS NOT NULL
        AND session.revoked_at IS NULL AND session.created_at <= ? AND session.expires_at > ?
      ON CONFLICT DO NOTHING
    `).bind(id, section, section, input.title, input.body, now, sessionId, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT ?, 'website_content_revision', id, 'create', created_by, created_at, version
      FROM website_content_revisions WHERE id = ?
    `).bind(auditId, id),
  ])
  return created.meta.changes === 1 ? { id } : null
}

export async function publishHomeSectionRevision(db: Database, sessionId: string, section: SectionKey, revisionId: string) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [published] = await binding.batch([
    binding.prepare(`
      INSERT INTO website_content_publications (id, revision_id, published_by, published_at)
      SELECT ?, revision.id, actor.id, ?
      FROM website_content_revisions AS revision
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE revision.id = ? AND revision.page_key = 'home' AND revision.section_key = ?
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
        AND COALESCE((
          SELECT current.revision_id FROM website_content_publications AS current
          JOIN website_content_revisions AS current_revision ON current_revision.id = current.revision_id
          WHERE current_revision.page_key = 'home' AND current_revision.section_key = ?
          ORDER BY current.rowid DESC LIMIT 1
        ), '') <> revision.id
    `).bind(id, now, sessionId, revisionId, section, now, now, section),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT ?, 'website_content_revision', revision.id, 'publish', publication.published_by,
        publication.published_at, revision.version
      FROM website_content_publications AS publication
      JOIN website_content_revisions AS revision ON revision.id = publication.revision_id
      WHERE publication.id = ?
    `).bind(auditId, id),
  ])
  return published.meta.changes === 1
}

export async function readPublishedHomeSection(db: Database, section: SectionKey) {
  return await db.$client.prepare(`
    SELECT revision.title, revision.body
    FROM website_content_publications AS publication
    JOIN website_content_revisions AS revision ON revision.id = publication.revision_id
    WHERE revision.page_key = 'home' AND revision.section_key = ?
    ORDER BY publication.rowid DESC LIMIT 1
  `).bind(section).first<{ title: string, body: string }>() ?? null
}

type RevisionRow = { id: string, version: number, title: string, body: string, createdAt: number }

export async function readHomeSectionEditor(db: Database, section: SectionKey, page: number) {
  const [history, published] = await db.$client.batch([
    db.$client.prepare(`
      SELECT id, version, title, body, created_at AS createdAt
      FROM website_content_revisions
      WHERE page_key = 'home' AND section_key = ?
      ORDER BY version DESC LIMIT 26 OFFSET ?
    `).bind(section, (page - 1) * 25),
    db.$client.prepare(`
      SELECT revision_id AS revisionId FROM website_content_publications AS publication
      JOIN website_content_revisions AS revision ON revision.id = publication.revision_id
      WHERE revision.page_key = 'home' AND revision.section_key = ?
      ORDER BY publication.rowid DESC LIMIT 1
    `).bind(section),
  ])
  const rows = history.results as RevisionRow[]
  const latest = published.results[0] as { revisionId: string } | undefined
  return { revisions: rows.slice(0, 25), hasNextPage: rows.length > 25,
    publishedRevisionId: latest?.revisionId ?? null }
}
