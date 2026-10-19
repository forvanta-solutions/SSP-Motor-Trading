import { z } from 'zod'
import { detectVehiclePhotoType, maxVehiclePhotoBytes } from '../../../../../shared/validation/vehicle-photo'
import { requireLocalRole } from '../../../../utils/local-role-guard'

interface PhotoBucket {
  put: (key: string, data: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (keys: string[]) => Promise<void>
}

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const vehicleId = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  if (!vehicleId.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle ID' })
  }

  const env = event.context.cloudflare?.env as { PRIVATE_FILES?: PhotoBucket } | undefined
  const bucket = env?.PRIVATE_FILES
  if (!bucket) {
    throw createError({ statusCode: 503, statusMessage: 'Vehicle photo storage unavailable' })
  }

  if (!getHeader(event, 'content-type')?.toLowerCase().startsWith('multipart/form-data;')) {
    throw createError({ statusCode: 415, statusMessage: 'Expected multipart form data' })
  }

  const contentLength = getHeader(event, 'content-length')
  if (contentLength === undefined) {
    throw createError({ statusCode: 411, statusMessage: 'Content-Length required' })
  }
  if (!/^\d+$/.test(contentLength) || Number(contentLength) > 2 * maxVehiclePhotoBytes + 8192) {
    throw createError({ statusCode: 413, statusMessage: 'Photo upload too large' })
  }

  const parts = await readMultipartFormData(event)
  const image = parts?.find(part => part.name === 'image')
  const thumbnail = parts?.find(part => part.name === 'thumbnail')
  if (parts?.length !== 2 || !image || !thumbnail
    || detectVehiclePhotoType(image.data) !== 'image/webp'
    || detectVehiclePhotoType(thumbnail.data) !== 'image/webp') {
    throw createError({ statusCode: 400, statusMessage: 'Provide a WebP image and thumbnail, each up to 5 MB' })
  }

  const photoId = crypto.randomUUID()
  const prefix = `vehicles/${vehicleId.data}/${photoId}`
  const imageKey = `${prefix}.webp`
  const thumbnailKey = `${prefix}-thumbnail.webp`
  const options = { httpMetadata: { contentType: 'image/webp' } }
  const cleanup = async () => {
    await bucket.delete([imageKey, thumbnailKey]).catch(() => {
      console.warn('Vehicle photo cleanup failed', { photoId })
    })
  }

  try {
    await bucket.put(imageKey, image.data, options)
    await bucket.put(thumbnailKey, thumbnail.data, options)
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store the photo' })
  }

  const now = Date.now()
  // Choose a free position while inserting so concurrent requests cannot exceed the photo limit.
  const stored = await db.$client.prepare(`
    WITH positions(position) AS (VALUES (1), (2), (3), (4), (5), (6), (7), (8), (9), (10))
    INSERT INTO vehicle_photos (id, vehicle_id, position, image_object_key, thumbnail_object_key)
    SELECT ?, vehicles.id, positions.position, ?, ?
    FROM vehicles CROSS JOIN positions
    JOIN user_sessions ON user_sessions.id = ?
    JOIN users ON users.id = user_sessions.user_id
    WHERE vehicles.id = ?
      AND users.role IN ('ceo', 'staff')
      AND (users.role = 'staff' OR user_sessions.mfa_verified_at IS NOT NULL)
      AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
      AND user_sessions.revoked_at IS NULL
      AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
      AND NOT EXISTS (
        SELECT 1 FROM vehicle_photos
        WHERE vehicle_id = vehicles.id AND position = positions.position
      )
    ORDER BY positions.position
    LIMIT 1
    RETURNING position
  `).bind(photoId, imageKey, thumbnailKey, session.id, vehicleId.data, now, now)
    .first<{ position: number }>()
    .catch(() => {
      // A failed response can be ambiguous. Keep the objects so a committed row can still reference them.
      console.warn('Vehicle photo metadata write could not be confirmed', { photoId })
      throw createError({ statusCode: 503, statusMessage: 'Could not confirm photo upload. Refresh before retrying.' })
    })

  if (!stored) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'Vehicle or session unavailable, or the photo limit was reached' })
  }

  setResponseStatus(event, 201)
  return { id: photoId, position: stored.position }
})
