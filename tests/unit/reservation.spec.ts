import { expect, it } from 'vitest'
import { createReservationSchema } from '../../shared/validation/reservation'

const input = {
  customerId: '00000000-0000-4000-8000-000000000001',
  vehicleId: '00000000-0000-4000-8000-000000000002',
  expiryDate: '2027-01-01',
  expiryTime: '00:15',
}

it('converts Colombo expiry to UTC across the year boundary', () => {
  expect(createReservationSchema.parse({ ...input, notes: '  ' })).toEqual({
    customerId: input.customerId,
    vehicleId: input.vehicleId,
    expiresAt: Date.UTC(2026, 11, 31, 18, 45),
    notes: null,
  })
})

it.each([
  { expiryDate: '2027-02-29' },
  { expiryTime: '24:00' },
  { expiryTime: '00:15Z' },
  { deposit: 1 },
  { price: 1 },
])('rejects invalid or unexpected input %j', (fields) => {
  expect(createReservationSchema.safeParse({ ...input, ...fields }).success).toBe(false)
})
