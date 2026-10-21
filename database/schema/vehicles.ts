import { sql } from 'drizzle-orm'
import { check, index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { branches } from './branches'

export const vehicles = sqliteTable('vehicles', {
  id: text('id').primaryKey().notNull(),
  reference: text('reference').notNull(),
  branchId: text('branch_id').notNull().references(() => branches.id),
  make: text('make').notNull(),
  model: text('model').notNull(),
  grade: text('grade'),
  chassis: text('chassis'),
  registration: text('registration'),
  manufactureYear: integer('manufacture_year'),
  firstRegistrationYear: integer('first_registration_year'),
  category: text('category'),
  bodyType: text('body_type'),
  exteriorColor: text('exterior_color'),
  interiorColor: text('interior_color'),
  fuelType: text('fuel_type'),
  transmission: text('transmission'),
  engineCapacityCc: integer('engine_capacity_cc'),
  mileageKm: integer('mileage_km'),
  drivetrain: text('drivetrain'),
  seatCount: integer('seat_count'),
  batteryCapacityKwh: real('battery_capacity_kwh'),
  electricRangeKm: integer('electric_range_km'),
  condition: text('condition'),
  originCountry: text('origin_country'),
  auctionGrade: text('auction_grade'),
  // Private R2 object key, resolved only by an authorized auction-sheet endpoint.
  auctionSheetObjectKey: text('auction_sheet_object_key'),
  // UTC timestamps in milliseconds. A null milestone has no recorded date.
  branchArrivedAt: integer('branch_arrived_at'),
  customsClearedAt: integer('customs_cleared_at'),
  listingTitle: text('listing_title'),
  listingDescription: text('listing_description'),
  listingFeatures: text('listing_features', { mode: 'json' }).$type<string[]>(),
  negotiable: integer('negotiable', { mode: 'boolean' }).notNull().default(false),
  internalVideoUrl: text('internal_video_url'),
  // UTC milliseconds for the current publication, or null when unpublished.
  publishedAt: integer('published_at'),
  // Manual inventory restriction, separate from arrival and transaction allocation.
  availabilityRestriction: text('availability_restriction', { enum: ['unavailable', 'archived'] }),
  version: integer('version').notNull().default(1),
}, table => [
  uniqueIndex('vehicles_reference_unique').on(table.reference),
  uniqueIndex('vehicles_chassis_unique').on(sql`upper(trim(${table.chassis}))`),
  index('vehicles_branch_idx').on(table.branchId),
  check('vehicles_version_positive', sql`typeof(${table.version}) = 'integer' AND ${table.version} >= 1`),
  check('vehicles_make_model_required', sql`
    length(trim(${table.make})) > 0 AND length(trim(${table.model})) > 0
  `),
  check('vehicles_chassis_nonblank', sql`
    ${table.chassis} IS NULL OR length(trim(${table.chassis})) > 0
  `),
])
