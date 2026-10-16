import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import type { vehicleIdentitySchema } from '../../../shared/validation/vehicle-identity'

type Database = ReturnType<typeof drizzle>
type VehicleIdentity = z.output<typeof vehicleIdentitySchema>

/** The caller must authorize the edit and validate the identity and expected version. */
export async function editVehicle(db: Database, actorId: string, id: string, expectedVersion: number, identity: VehicleIdentity) {
  const eventId = crypto.randomUUID()
  const binding = db.$client

  // Only an edit against the current version can claim an audit event and change the row.
  const [, updated] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, previous_version, resulting_version)
      SELECT ?, 'vehicle', id, 'edit_identity', ?, ?, version, version + 1
      FROM vehicles
      WHERE id = ? AND version = ?
    `).bind(eventId, actorId, Date.now(), id, expectedVersion),
    binding.prepare(`
      UPDATE vehicles
      SET branch_id = ?, make = ?, model = ?, grade = ?, chassis = ?, registration = ?,
        manufacture_year = CASE WHEN ? THEN ? ELSE manufacture_year END,
        first_registration_year = CASE WHEN ? THEN ? ELSE first_registration_year END,
        category = CASE WHEN ? THEN ? ELSE category END,
        body_type = CASE WHEN ? THEN ? ELSE body_type END,
        exterior_color = CASE WHEN ? THEN ? ELSE exterior_color END,
        interior_color = CASE WHEN ? THEN ? ELSE interior_color END,
        fuel_type = CASE WHEN ? THEN ? ELSE fuel_type END,
        transmission = CASE WHEN ? THEN ? ELSE transmission END,
        engine_capacity_cc = CASE WHEN ? THEN ? ELSE engine_capacity_cc END,
        mileage_km = CASE WHEN ? THEN ? ELSE mileage_km END,
        drivetrain = CASE WHEN ? THEN ? ELSE drivetrain END,
        seat_count = CASE WHEN ? THEN ? ELSE seat_count END,
        battery_capacity_kwh = CASE WHEN ? THEN ? ELSE battery_capacity_kwh END,
        electric_range_km = CASE WHEN ? THEN ? ELSE electric_range_km END,
        condition = CASE WHEN ? THEN ? ELSE condition END,
        origin_country = CASE WHEN ? THEN ? ELSE origin_country END,
        auction_grade = CASE WHEN ? THEN ? ELSE auction_grade END,
        listing_title = CASE WHEN ? THEN ? ELSE listing_title END,
        listing_description = CASE WHEN ? THEN ? ELSE listing_description END,
        listing_features = CASE WHEN ? THEN ? ELSE listing_features END,
        negotiable = CASE WHEN ? THEN ? ELSE negotiable END,
        internal_video_url = CASE WHEN ? THEN ? ELSE internal_video_url END,
        version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(
      identity.branchId,
      identity.make,
      identity.model,
      identity.grade ?? null,
      identity.chassis ?? null,
      identity.registration ?? null,
      identity.manufactureYear !== undefined ? 1 : 0,
      identity.manufactureYear ?? null,
      identity.firstRegistrationYear !== undefined ? 1 : 0,
      identity.firstRegistrationYear ?? null,
      identity.category !== undefined ? 1 : 0,
      identity.category ?? null,
      identity.bodyType !== undefined ? 1 : 0,
      identity.bodyType ?? null,
      identity.exteriorColor !== undefined ? 1 : 0,
      identity.exteriorColor ?? null,
      identity.interiorColor !== undefined ? 1 : 0,
      identity.interiorColor ?? null,
      identity.fuelType !== undefined ? 1 : 0,
      identity.fuelType ?? null,
      identity.transmission !== undefined ? 1 : 0,
      identity.transmission ?? null,
      identity.engineCapacityCc !== undefined ? 1 : 0,
      identity.engineCapacityCc ?? null,
      identity.mileageKm !== undefined ? 1 : 0,
      identity.mileageKm ?? null,
      identity.drivetrain !== undefined ? 1 : 0,
      identity.drivetrain ?? null,
      identity.seatCount !== undefined ? 1 : 0,
      identity.seatCount ?? null,
      identity.batteryCapacityKwh !== undefined ? 1 : 0,
      identity.batteryCapacityKwh ?? null,
      identity.electricRangeKm !== undefined ? 1 : 0,
      identity.electricRangeKm ?? null,
      identity.condition !== undefined ? 1 : 0,
      identity.condition ?? null,
      identity.originCountry !== undefined ? 1 : 0,
      identity.originCountry ?? null,
      identity.auctionGrade !== undefined ? 1 : 0,
      identity.auctionGrade ?? null,
      identity.listingTitle !== undefined ? 1 : 0,
      identity.listingTitle ?? null,
      identity.listingDescription !== undefined ? 1 : 0,
      identity.listingDescription ?? null,
      identity.listingFeatures !== undefined ? 1 : 0,
      identity.listingFeatures == null ? null : JSON.stringify(identity.listingFeatures),
      identity.negotiable !== undefined ? 1 : 0,
      identity.negotiable ? 1 : 0,
      identity.internalVideoUrl !== undefined ? 1 : 0,
      identity.internalVideoUrl ?? null,
      eventId,
    ),
  ])

  return updated.meta.changes === 1 ? { id, version: expectedVersion + 1 } : null
}
