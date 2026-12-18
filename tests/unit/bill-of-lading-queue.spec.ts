import { describe, expect, it } from 'vitest'
import { billOfLadingQueueQuerySchema } from '../../shared/validation/bill-of-lading-queue'

describe('Bill of Lading queue query', () => {
  it('defaults to the first page of imports awaiting a decision', () => {
    expect(billOfLadingQueueQuerySchema.parse({})).toEqual({ page: 1, status: 'awaiting' })
  })

  it('accepts every status filter', () => {
    for (const status of ['all', 'awaiting', 'approved', 'rejected', 'on_hold']) {
      expect(billOfLadingQueueQuerySchema.safeParse({ status }).success).toBe(true)
    }
  })

  it('rejects bad pages and unknown statuses', () => {
    expect(billOfLadingQueueQuerySchema.safeParse({ page: '0' }).success).toBe(false)
    expect(billOfLadingQueueQuerySchema.safeParse({ page: 'abc' }).success).toBe(false)
    expect(billOfLadingQueueQuerySchema.safeParse({ status: 'issued' }).success).toBe(false)
  })
})
