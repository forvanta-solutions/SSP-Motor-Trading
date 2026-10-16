import { expect, it } from 'vitest'
import { vehiclePriceSchema } from '../../shared/validation/vehicle-price'

it('converts decimal LKR to exact minor units and trims the reason', () => {
  expect(vehiclePriceSchema.parse({ version: 1, amount: '35000000.01', reason: ' Initial price ' }))
    .toEqual({ version: 1, amount: 3_500_000_001, reason: 'Initial price' })
})

it.each(['0', '-1', '1.001', '1e6', '90071992547409.92'])('rejects invalid price %s', (amount) => {
  expect(vehiclePriceSchema.safeParse({ version: 1, amount, reason: 'Initial price' }).success).toBe(false)
})
