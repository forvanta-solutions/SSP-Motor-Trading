import { sql } from 'drizzle-orm'
import { quotationDecisions } from '../../../database/schema/quotation-decisions'
import { quotationRevisions } from '../../../database/schema/quotation-revisions'

export function quotationStatusAt(now: number) {
  return sql<'draft' | 'approved' | 'rejected' | 'expired' | 'cancelled'>`
    CASE
      WHEN ${quotationRevisions.cancelledAt} IS NOT NULL THEN 'cancelled'
      WHEN ${quotationDecisions.decision} = 'reject' THEN 'rejected'
      WHEN ${quotationRevisions.expiresAt} <= ${now} THEN 'expired'
      WHEN ${quotationDecisions.decision} = 'approve' THEN 'approved'
      ELSE 'draft'
    END
  `
}
