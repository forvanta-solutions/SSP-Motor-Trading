// Use inside a query over the unaliased import_payments table.
export const importPaymentNetAmountSql = `(
  import_payments.amount_minor
  - COALESCE((
    SELECT SUM(refund.amount_minor) FROM payment_refunds AS refund
    JOIN payment_refund_decisions AS decision ON decision.refund_id = refund.id AND decision.decision = 'verify'
    JOIN payment_refund_executions AS execution ON execution.refund_id = refund.id
    WHERE refund.import_payment_id = import_payments.id
  ), 0)
  + COALESCE((
    SELECT SUM(correction.amount_delta_minor) FROM payment_corrections AS correction
    WHERE correction.import_payment_id = import_payments.id
  ), 0)
)`
