import { paymentInboxQuerySchema, type PaymentInboxPage, type PaymentInboxRow } from '../../../shared/validation/payment-inbox'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25

// Read-only inbox of payments recorded against sales. Verification still happens on the
// sale record, where the existing decision rules (no self-verification) apply.
export default defineEventHandler(async (event): Promise<PaymentInboxPage> => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const query = paymentInboxQuerySchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Invalid payment list parameters' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const { page, search, status } = query.data
  const { results } = await db.$client.prepare(`
    SELECT payment.id, payment.reference, decision.receipt_reference AS receiptReference,
      sales.id AS saleId, sales.reference AS saleReference,
      customers.name AS customerName, customers.reference AS customerReference,
      vehicles.reference AS vehicleReference,
      payment.stage, payment.payer, payment.payer_name AS payerName, payment.method, payment.status,
      payment.amount_minor AS amountMinor, payment.paid_at AS paidAt, payment.recorded_at AS recordedAt
    FROM sale_payments AS payment
    JOIN sales ON sales.id = payment.sale_id
    JOIN customers ON customers.id = sales.customer_id
    JOIN vehicles ON vehicles.id = sales.vehicle_id
    LEFT JOIN sale_payment_decisions AS decision ON decision.payment_id = payment.id
    WHERE (?1 = 'all' OR payment.status = ?1)
      AND (?2 = '' OR instr(payment.reference, ?2) > 0 OR instr(sales.reference, ?2) > 0
        OR instr(customers.reference, ?2) > 0 OR instr(vehicles.reference, ?2) > 0)
    ORDER BY payment.recorded_at DESC, payment.id DESC
    LIMIT ?3 OFFSET ?4
  `).bind(status, search, pageSize + 1, (page - 1) * pageSize).all<PaymentInboxRow>()

  const totals = await db.$client.prepare(`
    SELECT
      COALESCE(SUM(status = 'pending'), 0) AS pending,
      COALESCE(SUM(status = 'verified'), 0) AS verified,
      COALESCE(SUM(status = 'rejected'), 0) AS rejected,
      COALESCE(SUM(CASE WHEN status = 'pending' THEN amount_minor ELSE 0 END), 0) AS pendingAmountMinor
    FROM sale_payments
  `).first<PaymentInboxPage['summary']>()

  return {
    payments: results.slice(0, pageSize),
    hasNextPage: results.length > pageSize,
    summary: totals ?? { pending: 0, verified: 0, rejected: 0, pendingAmountMinor: 0 },
  }
})
