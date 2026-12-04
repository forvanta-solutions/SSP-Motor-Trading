import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { homeHeroRevisionSchema } from '../../../shared/validation/website-content'

export async function createHomeHeroRevision(
  db: ReturnType<typeof drizzle>, sessionId: string, input: z.output<typeof homeHeroRevisionSchema>,
) {
  const now = Date.now()
  const id = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const binding = db.$client
  const [created] = await binding.batch([
    binding.prepare(`
      INSERT INTO website_content_revisions
        (id, page_key, section_key, version, title, body, created_by, created_at)
      SELECT ?, 'home', 'hero',
        COALESCE((SELECT MAX(version) FROM website_content_revisions
          WHERE page_key = 'home' AND section_key = 'hero'), 0) + 1,
        ?, ?, actor.id, ?
      FROM user_sessions AS session JOIN users AS actor ON actor.id = session.user_id
      WHERE session.id = ? AND actor.role = 'ceo' AND actor.activated_at IS NOT NULL
        AND actor.disabled_at IS NULL AND session.mfa_verified_at IS NOT NULL
        AND session.revoked_at IS NULL AND session.created_at <= ? AND session.expires_at > ?
      ON CONFLICT DO NOTHING
    `).bind(id, input.title, input.body, now, sessionId, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT ?, 'website_content_revision', id, 'create', created_by, created_at, version
      FROM website_content_revisions WHERE id = ?
    `).bind(auditId, id),
  ])
  return created.meta.changes === 1 ? { id } : null
}
