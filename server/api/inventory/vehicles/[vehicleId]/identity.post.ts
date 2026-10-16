import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { branches } from '../../../../../database/schema/branches'
import { vehicles } from '../../../../../database/schema/vehicles'
import { vehicleIdentitySchema } from '../../../../../shared/validation/vehicle-identity'
import { editVehicle } from '../../../../services/inventory/edit-vehicle'
import { requireLocalRole } from '../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../utils/read-auth-json'
import { createValidationError } from '../../../../utils/validation-error'

const editIdentitySchema = vehicleIdentitySchema.extend({
  version: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER - 1),
})

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))

  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle ID' })
  }

  const input = editIdentitySchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('inventory.editVehicleIdentity', input.error, {
      branchId: 'Select a valid branch.',
      make: 'Enter a make of up to 100 characters.',
      model: 'Enter a model of up to 100 characters.',
      grade: 'Enter a grade of up to 100 characters.',
      chassis: 'Enter a chassis number of up to 100 characters.',
      registration: 'Enter a registration of up to 100 characters.',
      manufactureYear: 'Enter a four-digit year.',
      firstRegistrationYear: 'Enter a four-digit year.',
      category: 'Enter up to 100 characters.',
      bodyType: 'Enter up to 100 characters.',
      exteriorColor: 'Enter up to 100 characters.',
      interiorColor: 'Enter up to 100 characters.',
      fuelType: 'Enter up to 100 characters.',
      transmission: 'Enter up to 100 characters.',
      engineCapacityCc: 'Enter a positive whole number in cc.',
      mileageKm: 'Enter a non-negative whole number in kilometres.',
      drivetrain: 'Enter up to 100 characters.',
      seatCount: 'Enter a positive whole number.',
      batteryCapacityKwh: 'Enter a positive battery capacity in kWh.',
      electricRangeKm: 'Enter a positive whole number in kilometres.',
      condition: 'Enter up to 100 characters.',
      originCountry: 'Enter up to 100 characters.',
      auctionGrade: 'Enter up to 100 characters.',
      listingTitle: 'Enter up to 100 characters.',
      listingDescription: 'Enter up to 2,000 characters.',
      listingFeatures: 'Enter up to 10 features of 100 characters each.',
      negotiable: 'Select whether the listing is negotiable.',
      internalVideoUrl: 'Enter a valid HTTPS URL of up to 500 characters.',
      version: 'Reload the vehicle and try again.',
    })
  }

  const { version, ...identity } = input.data
  const vehicle = await db.select({ id: vehicles.id }).from(vehicles)
    .where(eq(vehicles.id, id.data)).get()

  if (!vehicle) {
    throw createError({ statusCode: 404, statusMessage: 'Vehicle not found' })
  }

  const branch = await db.select({ id: branches.id }).from(branches)
    .where(eq(branches.id, identity.branchId)).get()

  if (!branch) {
    throw createError({ statusCode: 404, statusMessage: 'Branch unavailable' })
  }

  const updated = await editVehicle(db, session.userId, id.data, version, identity)
    .catch((error: unknown) => {
      let cause = error
      while (cause instanceof Error) {
        if (/UNIQUE constraint failed:[^\r\n]*vehicles_chassis_unique/i.test(cause.message)) {
          throw createError({ statusCode: 409, statusMessage: 'Chassis already registered' })
        }
        cause = cause.cause
      }

      throw createError({ statusCode: 500, statusMessage: 'Vehicle edit failed' })
    })

  if (!updated) {
    throw createError({ statusCode: 409, statusMessage: 'Vehicle changed. Reload before editing again.' })
  }

  return updated
})
