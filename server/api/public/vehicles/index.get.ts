import { drizzle } from 'drizzle-orm/d1'
import { z } from 'zod'
import { listPublicCatalogue } from '../../../services/public/catalogue-list'

const querySchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  search: z.string().trim().max(100).default(''),
})

export default defineEventHandler(async (event) => {
  const query = querySchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid catalogue search' })
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as { DB?: Parameters<typeof drizzle>[0] } | undefined
  if (!env?.DB) throw createError({ statusCode: 503, statusMessage: 'Catalogue unavailable' })
  return listPublicCatalogue(drizzle(env.DB), query.data.page, query.data.search)
})
