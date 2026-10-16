import { z } from 'zod'

const identityText = z.string().trim().min(1).max(100)
const optionalIdentityText = z.string().trim().max(100)
  .transform(value => value === '' ? null : value)
  .nullish()

export const vehicleIdentitySchema = z.strictObject({
  branchId: z.uuid(),
  make: identityText,
  model: identityText,
  grade: optionalIdentityText,
  chassis: optionalIdentityText,
  registration: optionalIdentityText,
  manufactureYear: z.number().int().min(1000).max(9999).nullish(),
  firstRegistrationYear: z.number().int().min(1000).max(9999).nullish(),
  category: optionalIdentityText,
  bodyType: optionalIdentityText,
  exteriorColor: optionalIdentityText,
  interiorColor: optionalIdentityText,
  fuelType: optionalIdentityText,
  transmission: optionalIdentityText,
  engineCapacityCc: z.number().int().positive().nullish(),
  mileageKm: z.number().int().nonnegative().nullish(),
  drivetrain: optionalIdentityText,
  seatCount: z.number().int().positive().nullish(),
  batteryCapacityKwh: z.number().positive().nullish(),
  electricRangeKm: z.number().int().positive().nullish(),
  condition: optionalIdentityText,
  originCountry: optionalIdentityText,
  auctionGrade: optionalIdentityText,
  listingTitle: optionalIdentityText,
  listingDescription: z.string().trim().max(2000).transform(value => value === '' ? null : value).nullish(),
  listingFeatures: z.array(identityText).max(10).nullish(),
  negotiable: z.boolean().optional(),
  internalVideoUrl: z.url({ protocol: /^https$/ }).max(500).nullish(),
})
