import { drizzle } from 'drizzle-orm/d1'
import { legalContentKindSchema } from '../../../../shared/validation/legal-content'
import { readPublishedLegalContent } from '../../../services/website/legal-content'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const kind = legalContentKindSchema.safeParse(getRouterParam(event, 'kind'))
  if (!kind.success) throw createError({ statusCode: 404, statusMessage: 'Content unavailable' })
  const env = event.context.cloudflare?.env as { DB?: Parameters<typeof drizzle>[0] } | undefined
  if (!env?.DB) throw createError({ statusCode: 503, statusMessage: 'Content unavailable' })
  const content = await readPublishedLegalContent(drizzle(env.DB), kind.data)
  if (!content) throw createError({ statusCode: 404, statusMessage: 'Content unavailable' })
  return content
})
