import { expect, it } from 'vitest'
import { vehicleIdentitySchema } from '../../shared/validation/vehicle-identity'

const input = {
  branchId: '00000000-0000-4000-8000-000000000001',
  make: 'Toyota',
  model: 'Corolla',
}

it('accepts a vehicle before chassis and registration are available', () => {
  expect(vehicleIdentitySchema.parse(input)).toEqual(input)
})

it('trims identity fields and normalizes blank optional values', () => {
  expect(vehicleIdentitySchema.parse({
    ...input,
    make: ' Toyota ',
    grade: '  ',
    chassis: ' NZE-1234 ',
    registration: null,
  })).toEqual({
    ...input,
    grade: null,
    chassis: 'NZE-1234',
    registration: null,
  })
})

it.each([
  { category: 'A'.repeat(101) },
  { engineCapacityCc: 0 },
  { mileageKm: -1 },
  { seatCount: 2.5 },
  { batteryCapacityKwh: 0 },
  { electricRangeKm: 250.5 },
  { auctionGrade: 'A'.repeat(101) },
  { listingFeatures: [' '] },
  { listingFeatures: Array.from({ length: 11 }, () => 'Test feature') },
  { negotiable: 'false' },
  { internalVideoUrl: 'http://example.test/video' },
  { manufactureYear: 999 },
  { manufactureYear: 2020.5 },
  { firstRegistrationYear: '2022' },
  { firstRegistrationYear: 10000 },
  { make: '  ' },
  { model: '' },
  { branchId: 'invalid' },
  { chassis: 'A'.repeat(101) },
  { reference: 'VEH-2026-000001' },
  { sellingPrice: 1 },
])('rejects invalid or unexpected identity input %j', (fields) => {
  expect(vehicleIdentitySchema.safeParse({ ...input, ...fields }).success).toBe(false)
})
