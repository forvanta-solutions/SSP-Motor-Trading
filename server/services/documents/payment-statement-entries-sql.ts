export const paymentStatementEntriesSql = `receipts AS (
        SELECT original.*, COALESCE(sale.reference, imported.reference) AS paymentReference,
          COALESCE(sale.payer, imported.payer) AS payer, sale.payer_name AS payerName,
          COALESCE(sale.paid_at, imported.paid_at) AS paidAt,
          COALESCE(sale_decision.receipt_reference, import_decision.receipt_reference) AS receiptReference
        FROM originals AS original
        LEFT JOIN sale_payments AS sale ON sale.id = original.sale_payment_id
        LEFT JOIN import_payments AS imported ON imported.id = original.import_payment_id
        LEFT JOIN sale_payment_decisions AS sale_decision ON sale_decision.payment_id = sale.id
        LEFT JOIN import_payment_decisions AS import_decision ON import_decision.payment_id = imported.id
        WHERE original.status = 'verified'
      ), entries AS (
        SELECT 'payment' AS kind, paymentReference, receiptReference AS reference, stage, payer, payerName,
          amount_minor AS amountMinor, paidAt AS occurredAt, NULL AS reason, NULL AS description,
          paymentReference AS sortId FROM receipts
        UNION ALL
        SELECT 'refund', receipt.paymentReference, refund.reference, receipt.stage, receipt.payer, receipt.payerName,
          -refund.amount_minor, execution.executed_at, refund.reason, NULL, refund.id
        FROM receipts AS receipt JOIN payment_refunds AS refund ON refund.sale_payment_id = receipt.sale_payment_id
          OR refund.import_payment_id = receipt.import_payment_id
        JOIN payment_refund_executions AS execution ON execution.refund_id = refund.id
        JOIN payment_refund_decisions AS decision ON decision.refund_id = refund.id AND decision.decision = 'verify'
        UNION ALL
        SELECT correction.kind, receipt.paymentReference, NULL, receipt.stage, receipt.payer, receipt.payerName,
          correction.amount_delta_minor, correction.authorized_at, correction.reason, correction.corrected_description, correction.id
        FROM receipts AS receipt JOIN payment_corrections AS correction ON correction.sale_payment_id = receipt.sale_payment_id
          OR correction.import_payment_id = receipt.import_payment_id
      )
SELECT kind, paymentReference, reference, stage, payer, payerName, amountMinor, occurredAt, reason, description
      FROM entries ORDER BY occurredAt, CASE kind WHEN 'payment' THEN 0 ELSE 1 END, sortId
`
