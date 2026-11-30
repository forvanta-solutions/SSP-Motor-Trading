import { sql } from 'drizzle-orm'
import { saleCancellationAuthorizations } from '../../../database/schema/sale-cancellation-authorizations'
import { saleConfirmations } from '../../../database/schema/sale-confirmations'
import { sales } from '../../../database/schema/sales'

export function saleDraftStatusAt(now: number) {
  return sql<typeof sales.$inferSelect.status | 'confirmed' | 'cancellation_pending' | 'completed'>`CASE
    WHEN ${sales.status} = 'draft' AND EXISTS (
      SELECT 1 FROM sale_handovers AS handover
      JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
      WHERE handover.sale_id = ${sales.id}
    ) THEN 'completed'
    WHEN ${sales.status} = 'draft' AND EXISTS (
      SELECT 1 FROM ${saleCancellationAuthorizations} WHERE ${saleCancellationAuthorizations.saleId} = ${sales.id}
    ) THEN 'cancellation_pending'
    WHEN ${sales.status} = 'draft' AND EXISTS (
      SELECT 1 FROM ${saleConfirmations} WHERE ${saleConfirmations.saleId} = ${sales.id}
    ) THEN 'confirmed'
    WHEN ${sales.status} = 'draft' AND ${sales.expiresAt} <= ${now} THEN 'expired'
    ELSE ${sales.status}
  END`
}
