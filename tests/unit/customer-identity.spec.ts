import { expect, it } from 'vitest'
import { customerIdentitySchema } from '../../shared/validation/customer-identity'

const input = {
  name: ' Synthetic customer ',
  email: ' CUSTOMER@EXAMPLE.TEST ',
  identityType: 'passport',
  identityNumber: ' test-id-01 ',
  address: ' ',
}

it.each(['077 000 0001', '+94 (77) 000-0001', '0094770000001'])('normalizes %s to the same customer identity', (phone) => {
  expect(customerIdentitySchema.parse({ ...input, phone })).toEqual({
    name: 'Synthetic customer',
    phone: '+94770000001',
    email: 'customer@example.test',
    identityType: 'passport',
    identityNumber: 'TEST-ID-01',
    address: null,
  })
})

it('accepts an explicit international number and an omitted address', () => {
  const { address: _address, ...identity } = input
  expect(customerIdentitySchema.parse({ ...identity, phone: '+1 202 555 0100' }))
    .toMatchObject({ phone: '+12025550100' })
})

it.each(['077123', '+940770000001', '0770000001 ext 2'])('rejects invalid phone %s', (phone) => {
  expect(customerIdentitySchema.safeParse({ ...input, phone }).success).toBe(false)
})

it.each([{ identityType: 'other' }, { identityNumber: '  ' }, { reference: 'CUS-000001' }])(
  'rejects invalid or unexpected identity input %j',
  (fields) => {
    expect(customerIdentitySchema.safeParse({ ...input, phone: '0770000001', ...fields }).success).toBe(false)
  },
)
