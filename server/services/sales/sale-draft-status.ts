import { sql } from 'drizzle-orm'
import { saleConfirmations } from '../../../database/schema/sale-confirmations'
import { sales } from '../../../database/schema/sales'

export function saleDraftStatusAt(now: number) {
  return sql<typeof sales.$inferSelect.status | 'confirmed'>`CASE
    WHEN ${sales.status} = 'draft' AND EXISTS (
      SELECT 1 FROM ${saleConfirmations} WHERE ${saleConfirmations.saleId} = ${sales.id}
    ) THEN 'confirmed'
    WHEN ${sales.status} = 'draft' AND ${sales.expiresAt} <= ${now} THEN 'expired'
    ELSE ${sales.status}
  END`
}
