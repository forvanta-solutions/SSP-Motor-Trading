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
})
