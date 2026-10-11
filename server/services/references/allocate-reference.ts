import { lt, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { businessReferenceCounters } from '../../../database/schema/business-reference-counters'
import { getColomboBusinessDate } from '../../../shared/time/colombo'

type IndependentPrefix = 'CUS' | 'VEH' | 'RES' | 'IMP' | 'QUO' | 'SAL' | 'INV' | 'PAY' | 'REF' | 'COM' | 'ENQ'
type Database = ReturnType<typeof drizzle>

/** Allocates a number permanently. A failed downstream record creation may leave a gap. */
export async function allocateReference(db: Database, prefix: IndependentPrefix, now = Date.now()) {
  const year = prefix === 'CUS' ? 0 : getColomboBusinessDate(now).year
  const [counter] = await db.insert(businessReferenceCounters)
    .values({ prefix, year, lastIssued: 1 })
    .onConflictDoUpdate({
      target: [businessReferenceCounters.prefix, businessReferenceCounters.year],
      set: { lastIssued: sql`${businessReferenceCounters.lastIssued} + 1` },
      setWhere: lt(businessReferenceCounters.lastIssued, 999_999),
    })
    .returning({ sequence: businessReferenceCounters.lastIssued })

  if (!counter) {
    throw new RangeError('Business reference counter exhausted')
  }

  const sequence = String(counter.sequence).padStart(6, '0')
  return prefix === 'CUS' ? `CUS-${sequence}` : `${prefix}-${year}-${sequence}`
}
