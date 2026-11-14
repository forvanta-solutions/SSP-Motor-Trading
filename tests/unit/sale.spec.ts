import { describe, expect, it } from 'vitest'
import { saleDraftListSchema } from '../../shared/validation/sale'

describe('sale draft list filters', () => {
  it('normalizes reference searches and defaults to page one and all statuses', () => {
    expect(saleDraftListSchema.parse({ search: ' sal-2026 ' }))
      .toEqual({ page: 1, search: 'SAL-2026', status: 'all' })
  })

  it('rejects unsupported statuses and repeated page parameters', () => {
    expect(saleDraftListSchema.safeParse({ status: 'confirmed' }).success).toBe(false)
    expect(saleDraftListSchema.safeParse({ page: ['1', '2'] }).success).toBe(false)
  })
})
