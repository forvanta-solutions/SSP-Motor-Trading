import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { vehiclePhotos } from '../../../../../../database/schema/vehicle-photos'
import { requireLocalRole } from '../../../../../utils/local-role-guard'

interface PhotoBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>
}

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const vehicleId = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  const photoId = z.uuid().safeParse(getRouterParam(event, 'photoId'))
  const variant = z.enum(['image', 'thumbnail']).safeParse(getQuery(event).variant ?? 'image')
  if (!vehicleId.success || !photoId.success || !variant.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid photo request' })
  }

  const photo = await db.select({
    image: vehiclePhotos.imageObjectKey,
    thumbnail: vehiclePhotos.thumbnailObjectKey,
  }).from(vehiclePhotos).where(and(
    eq(vehiclePhotos.vehicleId, vehicleId.data),
    eq(vehiclePhotos.id, photoId.data),
  )).get()
  if (!photo) {
    throw createError({ statusCode: 404, statusMessage: 'Photo not found' })
  }

  const env = event.context.cloudflare?.env as { PRIVATE_FILES?: PhotoBucket } | undefined
  if (!env?.PRIVATE_FILES) {
    throw createError({ statusCode: 503, statusMessage: 'Vehicle photo storage unavailable' })
  }

  const object = await env.PRIVATE_FILES.get(photo[variant.data])
  if (!object) {
    throw createError({ statusCode: 404, statusMessage: 'Photo not found' })
  }

  setResponseHeader(event, 'Content-Type', 'image/webp')
  setResponseHeader(event, 'X-Content-Type-Options', 'nosniff')
  return sendStream(event, object.body)
})
