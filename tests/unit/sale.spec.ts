import { describe, expect, it } from 'vitest'
import { linkedImportSaleLookupSchema, saleDraftListSchema } from '../../shared/validation/sale'

describe('sale draft list filters', () => {
  it('normalizes reference searches and defaults to page one and all statuses', () => {
    expect(saleDraftListSchema.parse({ search: ' sal-2026 ' }))
      .toEqual({ page: 1, search: 'SAL-2026', status: 'all' })
  })

  it('rejects unsupported statuses and repeated page parameters', () => {
    expect(saleDraftListSchema.safeParse({ status: 'unknown' }).success).toBe(false)
    expect(saleDraftListSchema.safeParse({ page: ['1', '2'] }).success).toBe(false)
  })

  it('accepts confirmed sales as a filter', () => {
    expect(saleDraftListSchema.parse({ status: 'confirmed' }).status).toBe('confirmed')
  })
})

it('requires a complete import reference for linked sale lookup', () => {
  expect(linkedImportSaleLookupSchema.parse({ reference: ' imp-2026-000001 ' }).reference).toBe('IMP-2026-000001')
  expect(linkedImportSaleLookupSchema.safeParse({ reference: 'IMP-2026' }).success).toBe(false)
})
