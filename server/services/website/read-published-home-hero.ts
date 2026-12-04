import type { drizzle } from 'drizzle-orm/d1'

export async function readPublishedHomeHero(db: ReturnType<typeof drizzle>) {
  const row = await db.$client.prepare(`
    SELECT revision.title, revision.body
    FROM website_content_publications AS publication
    JOIN website_content_revisions AS revision ON revision.id = publication.revision_id
    WHERE revision.page_key = 'home' AND revision.section_key = 'hero'
    ORDER BY publication.rowid DESC LIMIT 1
  `).first<{ title: string, body: string }>()
  return row ?? null
}
