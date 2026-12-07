import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { legalContentKindSchema } from '../../../shared/validation/legal-content'

type Database = ReturnType<typeof drizzle>
type Kind = z.output<typeof legalContentKindSchema>

export async function createLegalContentRevision(db: Database, sessionId: string, kind: Kind, body: string) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO legal_content_revisions (id, kind, version, body, created_by, created_at)
      SELECT ?, ?, COALESCE((SELECT MAX(version) FROM legal_content_revisions WHERE kind = ?), 0) + 1,
        ?, actor.id, ?
      FROM user_sessions AS session JOIN users AS actor ON actor.id = session.user_id
      WHERE session.id = ? AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL
        AND actor.disabled_at IS NULL AND session.mfa_verified_at IS NOT NULL
        AND session.revoked_at IS NULL AND session.created_at <= ? AND session.expires_at > ?
      ON CONFLICT DO NOTHING
    `).bind(id, kind, kind, body, now, sessionId, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT ?, 'legal_content_revision', id, 'create', created_by, created_at, version
      FROM legal_content_revisions WHERE id = ?
    `).bind(auditId, id),
  ])
  return created.meta.changes === 1 ? { id } : null
}

export async function publishLegalContentRevision(db: Database, sessionId: string, kind: Kind, revisionId: string) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [published] = await binding.batch([
    binding.prepare(`
      INSERT INTO legal_content_publications (id, revision_id, published_by, published_at)
      SELECT ?, revision.id, actor.id, ?
      FROM legal_content_revisions AS revision
      JOIN user_sessions AS session ON session.id = ?
      JOIN users AS actor ON actor.id = session.user_id
      WHERE revision.id = ? AND revision.kind = ?
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
        AND COALESCE((SELECT current.revision_id FROM legal_content_publications AS current
          JOIN legal_content_revisions AS current_revision ON current_revision.id = current.revision_id
          WHERE current_revision.kind = ? ORDER BY current.rowid DESC LIMIT 1), '') <> revision.id
    `).bind(id, now, sessionId, revisionId, kind, now, now, kind),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT ?, 'legal_content_revision', revision.id, 'publish', publication.published_by,
        publication.published_at, revision.version
      FROM legal_content_publications AS publication
      JOIN legal_content_revisions AS revision ON revision.id = publication.revision_id
      WHERE publication.id = ?
    `).bind(auditId, id),
  ])
  return published.meta.changes === 1
}

export async function readPublishedLegalContent(db: Database, kind: Kind) {
  return await db.$client.prepare(`
    SELECT revision.version, revision.body, publication.published_at AS publishedAt
    FROM legal_content_publications AS publication
    JOIN legal_content_revisions AS revision ON revision.id = publication.revision_id
    WHERE revision.kind = ? ORDER BY publication.rowid DESC LIMIT 1
  `).bind(kind).first<{ version: number, body: string, publishedAt: number }>() ?? null
}

type Revision = { id: string, version: number, body: string, createdAt: number }

export async function readLegalContentEditor(db: Database, kind: Kind, page: number) {
  const [history, published] = await db.$client.batch([
    db.$client.prepare(`
      SELECT id, version, body, created_at AS createdAt FROM legal_content_revisions
      WHERE kind = ? ORDER BY version DESC LIMIT 26 OFFSET ?
    `).bind(kind, (page - 1) * 25),
    db.$client.prepare(`
      SELECT publication.revision_id AS revisionId FROM legal_content_publications AS publication
      JOIN legal_content_revisions AS revision ON revision.id = publication.revision_id
      WHERE revision.kind = ? ORDER BY publication.rowid DESC LIMIT 1
    `).bind(kind),
  ])
  const rows = history.results as Revision[]
  const current = published.results[0] as { revisionId: string } | undefined
  return {
    revisions: rows.slice(0, 25), hasNextPage: rows.length > 25,
    publishedRevisionId: current?.revisionId ?? null,
  }
}
