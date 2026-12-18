import { describe, expect, it } from 'vitest'
import { activityLogQuerySchema, colomboDayStart } from '../../shared/validation/activity-log'

describe('activity log query', () => {
  it('defaults to every record type on the first page', () => {
    expect(activityLogQuerySchema.parse({})).toEqual({ page: 1, search: '', entity: 'all' })
  })

  it('accepts a record type and a date range', () => {
    expect(activityLogQuerySchema.parse({ entity: 'sale', from: '2026-12-01', to: '2026-12-18' }))
      .toEqual({ page: 1, search: '', entity: 'sale', from: '2026-12-01', to: '2026-12-18' })
  })

  it('rejects reversed ranges, bad dates and unknown record types', () => {
    expect(activityLogQuerySchema.safeParse({ from: '2026-12-18', to: '2026-12-01' }).success).toBe(false)
    expect(activityLogQuerySchema.safeParse({ from: '18/12/2026' }).success).toBe(false)
    expect(activityLogQuerySchema.safeParse({ from: '2026-13-40' }).success).toBe(false)
    expect(activityLogQuerySchema.safeParse({ entity: 'user' }).success).toBe(false)
  })

  it('starts a business day at midnight Sri Lanka time', () => {
    expect(new Date(colomboDayStart('2026-12-18')).toISOString()).toBe('2026-12-17T18:30:00.000Z')
  })
})
