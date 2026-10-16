import { eq } from 'drizzle-orm'
import { branches } from '../../../../database/schema/branches'
import { vehicleIdentitySchema } from '../../../../shared/validation/vehicle-identity'
import { registerVehicle } from '../../../services/inventory/register-vehicle'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const input = vehicleIdentitySchema.safeParse(await readAuthJson(event))

  if (!input.success) {
    throw createValidationError('inventory.registerVehicle', input.error, {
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
    })
  }

  const branch = await db.select({ id: branches.id }).from(branches)
    .where(eq(branches.id, input.data.branchId)).get()

  if (!branch) {
    throw createError({ statusCode: 404, statusMessage: 'Branch unavailable' })
  }

  try {
    const vehicle = await registerVehicle(db, session.userId, input.data)
    setResponseStatus(event, 201)
    return vehicle
  } catch (error: unknown) {
    let cause = error
    while (cause instanceof Error) {
      if (/UNIQUE constraint failed:[^\r\n]*vehicles_chassis_unique/i.test(cause.message)) {
        throw createError({ statusCode: 409, statusMessage: 'Chassis already registered' })
      }
      cause = cause.cause
    }

    throw createError({ statusCode: 500, statusMessage: 'Vehicle registration failed' })
  }
})
