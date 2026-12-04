import type { drizzle } from 'drizzle-orm/d1'
import { publicVehicleEligibilitySql } from './catalogue-list'

type Database = ReturnType<typeof drizzle>

export async function readPublicPhotoKeys(db: Database, reference: string, photoId: string) {
  return await db.$client.prepare(`
    SELECT photo.image_object_key AS imageKey, photo.thumbnail_object_key AS thumbnailKey
    FROM vehicle_photos AS photo
    JOIN vehicles AS vehicle ON vehicle.id = photo.vehicle_id
    WHERE vehicle.reference = ? AND photo.id = ? AND ${publicVehicleEligibilitySql}
  `).bind(reference, photoId).first<{ imageKey: string, thumbnailKey: string }>() ?? null
}
