import { describe, expect, it } from 'vitest'
import { representativeSalesQuerySchema } from '../../shared/validation/sales-overview'

describe('representative sales query', () => {
  it('defaults to the first page of every status', () => {
    expect(representativeSalesQuerySchema.parse({})).toEqual({ page: 1, search: '', status: 'all' })
  })

  it('trims search and accepts each sale stage', () => {
    expect(representativeSalesQuerySchema.parse({ page: '2', search: ' Prius ', status: 'completed' }))
      .toEqual({ page: 2, search: 'Prius', status: 'completed' })
    for (const status of ['open', 'confirmed', 'cancellation_pending', 'expired', 'cancelled']) {
      expect(representativeSalesQuerySchema.safeParse({ status }).success).toBe(true)
    }
  })

  it('rejects bad pages, long searches and unknown statuses', () => {
    expect(representativeSalesQuerySchema.safeParse({ page: '0' }).success).toBe(false)
    expect(representativeSalesQuerySchema.safeParse({ search: 'x'.repeat(65) }).success).toBe(false)
    expect(representativeSalesQuerySchema.safeParse({ status: 'draft' }).success).toBe(false)
  })
})
