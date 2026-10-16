import type { drizzle } from 'drizzle-orm/d1'
import type { z } from 'zod'
import { businessAuditEvents } from '../../../database/schema/business-audit-events'
import { vehicles } from '../../../database/schema/vehicles'
import type { vehicleIdentitySchema } from '../../../shared/validation/vehicle-identity'
import { allocateReference } from '../references/allocate-reference'

type Database = ReturnType<typeof drizzle>
type VehicleIdentity = z.output<typeof vehicleIdentitySchema>

/** The caller must authorize registration and validate the vehicle identity. */
export async function registerVehicle(db: Database, actorId: string, identity: VehicleIdentity) {
  const occurredAt = Date.now()
  const reference = await allocateReference(db, 'VEH', occurredAt)
  const id = crypto.randomUUID()

  await db.batch([
    db.insert(vehicles).values({
      id,
      reference,
      branchId: identity.branchId,
      make: identity.make,
      model: identity.model,
      grade: identity.grade ?? null,
      chassis: identity.chassis ?? null,
      registration: identity.registration ?? null,
      manufactureYear: identity.manufactureYear ?? null,
      firstRegistrationYear: identity.firstRegistrationYear ?? null,
      category: identity.category ?? null,
      bodyType: identity.bodyType ?? null,
      exteriorColor: identity.exteriorColor ?? null,
      interiorColor: identity.interiorColor ?? null,
      fuelType: identity.fuelType ?? null,
      transmission: identity.transmission ?? null,
      engineCapacityCc: identity.engineCapacityCc ?? null,
      mileageKm: identity.mileageKm ?? null,
      drivetrain: identity.drivetrain ?? null,
      seatCount: identity.seatCount ?? null,
      batteryCapacityKwh: identity.batteryCapacityKwh ?? null,
      electricRangeKm: identity.electricRangeKm ?? null,
      condition: identity.condition ?? null,
      originCountry: identity.originCountry ?? null,
      auctionGrade: identity.auctionGrade ?? null,
      listingTitle: identity.listingTitle ?? null,
      listingDescription: identity.listingDescription ?? null,
      listingFeatures: identity.listingFeatures ?? null,
      negotiable: identity.negotiable ?? false,
      internalVideoUrl: identity.internalVideoUrl ?? null,
    }),
    db.insert(businessAuditEvents).values({
      id: crypto.randomUUID(),
      entityType: 'vehicle',
      entityId: id,
      action: 'register',
      actorId,
      occurredAt,
    }),
  ])

  return { id, reference }
}
