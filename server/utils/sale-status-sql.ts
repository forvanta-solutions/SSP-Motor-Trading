// Plain-SQL version of saleDraftStatusAt for raw read-only queries. ?1 must be bound to the current time in ms.
// A draft sale with no confirmation and no expiry reached is reported as 'open'.
export const saleStatusSql = `CASE
  WHEN sales.status = 'draft' AND EXISTS (
    SELECT 1 FROM sale_handovers AS handover
    JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
    WHERE handover.sale_id = sales.id
  ) THEN 'completed'
  WHEN sales.status = 'draft' AND EXISTS (
    SELECT 1 FROM sale_cancellation_authorizations AS cancellation WHERE cancellation.sale_id = sales.id
  ) THEN 'cancellation_pending'
  WHEN sales.status = 'draft' AND EXISTS (
    SELECT 1 FROM sale_confirmations AS confirmation WHERE confirmation.sale_id = sales.id
  ) THEN 'confirmed'
  WHEN sales.status = 'draft' AND sales.expires_at <= ?1 THEN 'expired'
  WHEN sales.status = 'draft' THEN 'open'
  ELSE sales.status
END`
