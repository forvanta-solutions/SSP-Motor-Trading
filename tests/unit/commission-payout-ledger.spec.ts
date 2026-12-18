import { describe, expect, it } from 'vitest'
import { commissionPayoutLedgerQuerySchema } from '../../shared/validation/commission-payout-ledger'

describe('commission payout ledger query', () => {
  it('defaults to every entry on the first page', () => {
    expect(commissionPayoutLedgerQuerySchema.parse({})).toEqual({ page: 1, search: '', status: 'all' })
  })

  it('keeps names in their own case and trims the search', () => {
    expect(commissionPayoutLedgerQuerySchema.parse({ page: '2', search: '  Kasun ', status: 'unpaid' }))
      .toEqual({ page: 2, search: 'Kasun', status: 'unpaid' })
  })

  it('rejects bad pages, long searches and unknown statuses', () => {
    expect(commissionPayoutLedgerQuerySchema.safeParse({ page: 'abc' }).success).toBe(false)
    expect(commissionPayoutLedgerQuerySchema.safeParse({ search: 'x'.repeat(65) }).success).toBe(false)
    expect(commissionPayoutLedgerQuerySchema.safeParse({ status: 'rejected' }).success).toBe(false)
  })
})
