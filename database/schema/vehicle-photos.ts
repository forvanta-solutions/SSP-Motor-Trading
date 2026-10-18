import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { vehicles } from './vehicles'

export const vehiclePhotos = sqliteTable('vehicle_photos', {
  id: text('id').primaryKey().notNull(),
  vehicleId: text('vehicle_id').notNull().references(() => vehicles.id),
  position: integer('position').notNull(),
  imageObjectKey: text('image_object_key').notNull(),
  thumbnailObjectKey: text('thumbnail_object_key').notNull(),
}, table => [
  uniqueIndex('vehicle_photos_vehicle_position_unique').on(table.vehicleId, table.position),
  check('vehicle_photos_position_valid', sql`
    typeof(${table.position}) = 'integer' AND ${table.position} BETWEEN 1 AND 10
  `),
  check('vehicle_photos_object_keys_valid', sql`
    length(trim(${table.imageObjectKey})) > 0
    AND length(trim(${table.thumbnailObjectKey})) > 0
    AND ${table.imageObjectKey} <> ${table.thumbnailObjectKey}
  `),
])
