import { drizzle } from 'drizzle-orm/d1'
import { z } from 'zod'
import { readPublicPhotoKeys } from '../../../../../services/public/catalogue-photo'

interface PhotoBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  const reference = z.string().regex(/^VEH-\d{4}-\d{6}$/).safeParse(getRouterParam(event, 'reference'))
  const photoId = z.uuid().safeParse(getRouterParam(event, 'photoId'))
  const variant = z.enum(['image', 'thumbnail']).safeParse(getQuery(event).variant ?? 'image')
  if (!reference.success || !photoId.success || !variant.success) {
    throw createError({ statusCode: 404, statusMessage: 'Photo not found' })
  }
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const env = event.context.cloudflare?.env as {
    DB?: Parameters<typeof drizzle>[0]
    PRIVATE_FILES?: PhotoBucket
  } | undefined
  if (!env?.DB || !env.PRIVATE_FILES) throw createError({ statusCode: 503, statusMessage: 'Photo storage unavailable' })
  const db = drizzle(env.DB)
  const photo = await readPublicPhotoKeys(db, reference.data, photoId.data)
  if (!photo) throw createError({ statusCode: 404, statusMessage: 'Photo not found' })
  const object = await env.PRIVATE_FILES.get(variant.data === 'image' ? photo.imageKey : photo.thumbnailKey)
  if (!object) throw createError({ statusCode: 404, statusMessage: 'Photo not found' })
  setResponseHeader(event, 'Content-Type', 'image/webp')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, object.body)
})
