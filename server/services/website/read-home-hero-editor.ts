import type { drizzle } from 'drizzle-orm/d1'

type RevisionRow = {
  id: string
  version: number
  title: string
  body: string
  createdAt: number
}

export async function readHomeHeroEditor(db: ReturnType<typeof drizzle>, page: number) {
  const binding = db.$client
  const [history, published] = await binding.batch([
    binding.prepare(`
      SELECT id, version, title, body, created_at AS createdAt
      FROM website_content_revisions
      WHERE page_key = 'home' AND section_key = 'hero'
      ORDER BY version DESC LIMIT 26 OFFSET ?
    `).bind((page - 1) * 25),
    binding.prepare(`
      SELECT revision_id AS revisionId FROM website_content_publications AS publication
      JOIN website_content_revisions AS revision ON revision.id = publication.revision_id
      WHERE revision.page_key = 'home' AND revision.section_key = 'hero'
      ORDER BY publication.rowid DESC LIMIT 1
    `),
  ])
  const rows = history.results as RevisionRow[]
  const latest = published.results[0] as { revisionId: string } | undefined
  return {
    revisions: rows.slice(0, 25),
    hasNextPage: rows.length > 25,
    publishedRevisionId: latest?.revisionId ?? null,
  }
}
