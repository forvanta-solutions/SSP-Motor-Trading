import { describe, expect, it } from 'vitest'
import { representativeDirectoryQuerySchema } from '../../shared/validation/representative-directory'

describe('representative directory query', () => {
  it('defaults to every representative on the first page', () => {
    expect(representativeDirectoryQuerySchema.parse({})).toEqual({ page: 1, search: '', status: 'all' })
  })

  it('accepts the account statuses and trims the search', () => {
    expect(representativeDirectoryQuerySchema.parse({ search: ' dilani ', status: 'pending' }))
      .toEqual({ page: 1, search: 'dilani', status: 'pending' })
    expect(representativeDirectoryQuerySchema.safeParse({ status: 'inactive' }).success).toBe(true)
  })

  it('rejects unknown statuses and long searches', () => {
    expect(representativeDirectoryQuerySchema.safeParse({ status: 'disabled' }).success).toBe(false)
    expect(representativeDirectoryQuerySchema.safeParse({ search: 'x'.repeat(65) }).success).toBe(false)
  })
})
