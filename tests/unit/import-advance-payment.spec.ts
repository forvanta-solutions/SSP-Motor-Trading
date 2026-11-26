import { describe, expect, it } from 'vitest'
import { createCashImportAdvanceSchema, importAdvanceLookupSchema } from '../../shared/validation/import-advance-payment'

const schema = createCashImportAdvanceSchema(Date.parse('2026-12-10T19:00:00Z'))
const payment = {
  submissionId: '00000000-0000-4000-8000-000000000001',
  stage: 'advance',
  payer: 'customer',
  method: 'cash',
  amount: '5000000.25',
  paymentDate: '2026-12-11',
}

describe('cash advance payment validation', () => {
  it('accepts the current Sri Lanka date and represents the amount in integer minor units', () => {
    expect(schema.parse(payment)).toMatchObject({
      stage: 'advance', payer: 'customer', method: 'cash', amountMinor: 500_000_025,
    })
  })

  it('requires a reason for a past Sri Lanka payment date', () => {
    const pastPayment = { ...payment, paymentDate: '2026-12-10' }
    expect(schema.safeParse({ ...pastPayment, backdateReason: ' ' }).success).toBe(false)
    expect(schema.parse({ ...pastPayment, backdateReason: ' Receipt entered later ' }).backdateReason)
      .toBe('Receipt entered later')
  })

  it.each([
    { paymentDate: '2026-12-12' },
    { amount: '0.00' },
    { amount: '1.001' },
    { stage: 'down_payment' },
    { payer: 'finance_company' },
    { method: 'cheque' },
  ])('rejects invalid or unsupported input %j', (override) => {
    expect(schema.safeParse({ ...payment, ...override }).success).toBe(false)
  })
})

describe('import advance lookup validation', () => {
  it('normalizes a complete import reference and defaults to advances on page one', () => {
    expect(importAdvanceLookupSchema.parse({ reference: ' imp-2026-000001 ' }))
      .toEqual({ reference: 'IMP-2026-000001', page: 1, stage: 'advance' })
  })

  it('accepts down payments as a separate stage and rejects final balance', () => {
    const query = { reference: 'IMP-2026-000001', stage: 'down_payment' }
    expect(importAdvanceLookupSchema.parse(query).stage).toBe('down_payment')
    expect(importAdvanceLookupSchema.safeParse({ ...query, stage: 'final_balance' }).success).toBe(false)
  })

  it('rejects partial references and repeated page parameters', () => {
    expect(importAdvanceLookupSchema.safeParse({ reference: 'IMP-2026' }).success).toBe(false)
    expect(importAdvanceLookupSchema.safeParse({ reference: 'IMP-2026-000001', page: ['1', '2'] }).success).toBe(false)
  })
})
