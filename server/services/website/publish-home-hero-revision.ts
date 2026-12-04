import type { drizzle } from 'drizzle-orm/d1'

export async function publishHomeHeroRevision(db: ReturnType<typeof drizzle>, sessionId: string, revisionId: string) {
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
      WHERE revision.id = ? AND revision.page_key = 'home' AND revision.section_key = 'hero'
        AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL AND actor.disabled_at IS NULL
        AND session.mfa_verified_at IS NOT NULL AND session.revoked_at IS NULL
        AND session.created_at <= ? AND session.expires_at > ?
        AND COALESCE((
          SELECT current.revision_id FROM website_content_publications AS current
          JOIN website_content_revisions AS current_revision ON current_revision.id = current.revision_id
          WHERE current_revision.page_key = 'home' AND current_revision.section_key = 'hero'
          ORDER BY current.rowid DESC LIMIT 1
        ), '') <> revision.id
    `).bind(id, now, sessionId, revisionId, now, now),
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
