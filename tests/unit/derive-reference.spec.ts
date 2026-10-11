import { expect, it } from 'vitest'
import { deriveHandoverReference, deriveReceiptReference } from '../../server/services/references/derive-reference'

it('preserves the original payment year and sequence', () => {
  expect(deriveReceiptReference('PAY-2026-000042')).toBe('REC-2026-000042')
})

it('preserves the original sale year and sequence', () => {
  expect(deriveHandoverReference('SAL-2025-999999')).toBe('HND-2025-999999')
})

it('rejects references from the wrong parent type', () => {
  expect(() => deriveReceiptReference('SAL-2026-000042')).toThrow(RangeError)
  expect(() => deriveHandoverReference('PAY-2026-000042')).toThrow(RangeError)
})

it.each(['PAY-2026-000000', 'PAY-2026-42', 'PAY-026-000042', 'PAY-2026-000042\n', 'REC-2026-000042'])(
  'rejects invalid payment reference %j',
  (reference) => {
    expect(() => deriveReceiptReference(reference)).toThrow(RangeError)
  },
)
