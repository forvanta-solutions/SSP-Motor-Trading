import { describe, expect, it } from 'vitest'
import { paymentInboxQuerySchema } from '../../shared/validation/payment-inbox'

describe('payment inbox query', () => {
  it('defaults to the first page of pending payments', () => {
    expect(paymentInboxQuerySchema.parse({})).toEqual({ page: 1, search: '', status: 'pending' })
  })

  it('normalizes search and accepts every status filter', () => {
    expect(paymentInboxQuerySchema.parse({ page: '3', search: ' sal-2026 ', status: 'all' }))
      .toEqual({ page: 3, search: 'SAL-2026', status: 'all' })
    for (const status of ['pending', 'verified', 'rejected']) {
      expect(paymentInboxQuerySchema.safeParse({ status }).success).toBe(true)
    }
  })

  it('rejects bad pages, long searches and unknown statuses', () => {
    expect(paymentInboxQuerySchema.safeParse({ page: '0' }).success).toBe(false)
    expect(paymentInboxQuerySchema.safeParse({ page: '100001' }).success).toBe(false)
    expect(paymentInboxQuerySchema.safeParse({ search: 'X'.repeat(33) }).success).toBe(false)
    expect(paymentInboxQuerySchema.safeParse({ status: 'refunded' }).success).toBe(false)
  })
})
