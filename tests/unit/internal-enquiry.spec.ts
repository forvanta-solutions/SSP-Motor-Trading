import { expect, it } from 'vitest'
import { internalEnquirySchema } from '../../shared/validation/internal-enquiry'

const enquiry = { name: 'Synthetic customer', channel: 'walk-in', message: ' Asked about stock. ' }

it('accepts a walk-in without contact details', () => {
  expect(internalEnquirySchema.parse(enquiry)).toEqual({ ...enquiry, message: 'Asked about stock.' })
})

it('normalizes optional phone and email when supplied', () => {
  expect(internalEnquirySchema.parse({
    ...enquiry,
    channel: 'phone',
    phone: '077 000 0001',
    email: ' SYNTHETIC@EXAMPLE.TEST ',
  })).toMatchObject({ phone: '+94770000001', email: 'synthetic@example.test' })
})

it.each([{ channel: 'website' }, { message: ' ' }, { reference: 'ENQ-2026-000001' }])(
  'rejects unsupported creation input %j',
  (fields) => {
    expect(internalEnquirySchema.safeParse({ ...enquiry, ...fields }).success).toBe(false)
  },
)
