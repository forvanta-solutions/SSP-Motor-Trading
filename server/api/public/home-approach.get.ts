import { drizzle } from 'drizzle-orm/d1'
import { readPublishedHomeSection } from '../../services/website/home-section-content'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as { DB?: Parameters<typeof drizzle>[0] } | undefined
  if (!env?.DB) return null
  return readPublishedHomeSection(drizzle(env.DB), 'approach')
})
