export const verifiedPaymentByReferenceSql = `
  SELECT payment.id AS sale_payment_id, NULL AS import_payment_id, payment.amount_minor
  FROM sale_payments AS payment
  JOIN sale_payment_decisions AS decision ON decision.payment_id = payment.id
    AND decision.decision = 'verify' AND decision.receipt_reference IS NOT NULL
  WHERE payment.reference = ? AND payment.status = 'verified'
  UNION ALL
  SELECT NULL, payment.id, payment.amount_minor
  FROM import_payments AS payment
  JOIN import_payment_decisions AS decision ON decision.payment_id = payment.id
    AND decision.decision = 'verify' AND decision.receipt_reference IS NOT NULL
  WHERE payment.reference = ? AND payment.status = 'verified'`
