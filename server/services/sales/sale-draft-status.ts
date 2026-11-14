import { sql } from 'drizzle-orm'
import { sales } from '../../../database/schema/sales'

export function saleDraftStatusAt(now: number) {
  return sql<typeof sales.$inferSelect.status>`CASE
    WHEN ${sales.status} = 'draft' AND ${sales.expiresAt} <= ${now} THEN 'expired'
    ELSE ${sales.status}
  END`
}
