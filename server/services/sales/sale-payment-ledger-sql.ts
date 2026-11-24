// Callers provide a single-row payment_scope CTE with the target sale_id.
export const salePaymentLedgerSql = `
  originals AS (
    SELECT payment.id AS sale_payment_id, NULL AS import_payment_id, payment.stage, payment.amount_minor, payment.status
    FROM sale_payments AS payment JOIN payment_scope AS scope ON scope.sale_id = payment.sale_id
    WHERE payment.status IN ('pending', 'verified')
    UNION ALL
    SELECT NULL, payment.id, payment.stage, payment.amount_minor, payment.status
    FROM sale_import_payment_transfers AS transfer
    JOIN payment_scope AS scope ON scope.sale_id = transfer.sale_id
    JOIN sales ON sales.id = transfer.sale_id
    JOIN import_payments AS payment ON payment.id = transfer.payment_id AND payment.import_id = sales.import_id
    WHERE payment.status = 'verified'
  ),
  payment_ledger AS (
    SELECT original.stage, original.amount_minor, original.status, COALESCE((
      SELECT SUM(refund.amount_minor) FROM payment_refunds AS refund
      JOIN payment_refund_decisions AS decision ON decision.refund_id = refund.id AND decision.decision = 'verify'
      JOIN payment_refund_executions AS execution ON execution.refund_id = refund.id
      WHERE refund.sale_payment_id = original.sale_payment_id OR refund.import_payment_id = original.import_payment_id
    ), 0) AS refund_minor, COALESCE((
      SELECT SUM(correction.amount_delta_minor) FROM payment_corrections AS correction
      WHERE correction.sale_payment_id = original.sale_payment_id OR correction.import_payment_id = original.import_payment_id
    ), 0) AS correction_delta_minor
    FROM originals AS original
  )`
