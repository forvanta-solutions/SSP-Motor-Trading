import { drizzle } from 'drizzle-orm/d1'
import { readPublishedHomeHero } from '../../services/website/read-published-home-hero'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as { DB?: Parameters<typeof drizzle>[0] } | undefined
  if (!env?.DB) return null
  return readPublishedHomeHero(drizzle(env.DB))
})
