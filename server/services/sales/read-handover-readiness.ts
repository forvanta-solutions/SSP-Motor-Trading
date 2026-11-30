import type { drizzle } from 'drizzle-orm/d1'
import { salePaymentLedgerSql } from './sale-payment-ledger-sql'

interface ReadinessRow {
  confirmed: number
  allocated: number
  arrived: number
  clearance: number
  reviewed: number
  checklistComplete: number
  delivered: number
  advanceMinor: number
  downPaymentMinor: number
  finalBalanceMinor: number
  totalMinor: number
  requiredAdvanceMinor: number
  requiredDownPaymentMinor: number
  sellingPriceMinor: number
}

export async function readHandoverReadiness(db: ReturnType<typeof drizzle>, saleId: string) {
  const row = await db.$client.prepare(`
    WITH payment_scope (sale_id) AS (VALUES (?)), ${salePaymentLedgerSql},
    verified AS (
      SELECT stage, amount_minor - refund_minor + correction_delta_minor AS net_minor
      FROM payment_ledger WHERE status = 'verified'
    ), totals AS (
      SELECT COALESCE(SUM(CASE WHEN stage = 'advance' THEN net_minor END), 0) AS advance_minor,
        COALESCE(SUM(CASE WHEN stage = 'down_payment' THEN net_minor END), 0) AS down_payment_minor,
        COALESCE(SUM(CASE WHEN stage = 'final_balance' THEN net_minor END), 0) AS final_balance_minor,
        COALESCE(SUM(net_minor), 0) AS total_minor
      FROM verified
    )
    SELECT CASE WHEN confirmation.sale_id IS NOT NULL AND cancellation.sale_id IS NULL THEN 1 ELSE 0 END AS confirmed,
      CASE WHEN allocation.owner_type = 'sale' AND allocation.owner_id = sale.id THEN 1 ELSE 0 END AS allocated,
      CASE WHEN vehicle.branch_arrived_at IS NOT NULL THEN 1 ELSE 0 END AS arrived,
      CASE WHEN NOT EXISTS (SELECT 1 FROM vehicle_imports WHERE vehicle_id = vehicle.id)
        OR vehicle.customs_cleared_at IS NOT NULL THEN 1 ELSE 0 END AS clearance,
      CASE WHEN review.decision = 'approve' THEN 1 ELSE 0 END AS reviewed,
      CASE WHEN handover.delivered_at IS NOT NULL AND handover.branch_id = vehicle.branch_id
        AND NOT EXISTS (SELECT 1 FROM json_each(handover.checklist) WHERE value = 'pending')
        THEN 1 ELSE 0 END AS checklistComplete,
      CASE WHEN handover.delivered_at IS NOT NULL THEN 1 ELSE 0 END AS delivered,
      totals.advance_minor AS advanceMinor, totals.down_payment_minor AS downPaymentMinor,
      totals.final_balance_minor AS finalBalanceMinor,
      totals.total_minor AS totalMinor, COALESCE(sale.advance_minor, 0) AS requiredAdvanceMinor,
      sale.down_payment_minor AS requiredDownPaymentMinor, sale.selling_price_minor AS sellingPriceMinor
    FROM sales AS sale
    JOIN vehicles AS vehicle ON vehicle.id = sale.vehicle_id
    LEFT JOIN sale_confirmations AS confirmation ON confirmation.sale_id = sale.id
    LEFT JOIN sale_cancellation_authorizations AS cancellation ON cancellation.sale_id = sale.id
    LEFT JOIN vehicle_allocations AS allocation ON allocation.vehicle_id = vehicle.id
    LEFT JOIN sale_handovers AS handover ON handover.sale_id = sale.id
    LEFT JOIN sale_handover_submissions AS submission ON submission.handover_id = handover.id
      AND submission.handover_version = handover.version
    LEFT JOIN sale_handover_reviews AS review ON review.handover_id = handover.id
      AND review.handover_version = handover.version
    CROSS JOIN totals
    WHERE sale.id = ? AND sale.status = 'draft' AND submission.handover_id IS NOT NULL
  `).bind(saleId, saleId).first<ReadinessRow>()
  if (!row) return null
  const checks = {
    confirmed: row.confirmed === 1,
    allocated: row.allocated === 1,
    arrived: row.arrived === 1,
    clearance: row.clearance === 1,
    reviewed: row.reviewed === 1,
    checklist: row.checklistComplete === 1,
    deliveryTime: row.delivered === 1,
    advance: row.advanceMinor === row.requiredAdvanceMinor,
    downPayment: row.downPaymentMinor === row.requiredDownPaymentMinor,
    exactSettlement: row.totalMinor === row.sellingPriceMinor
      && row.finalBalanceMinor === row.sellingPriceMinor - row.requiredAdvanceMinor - row.requiredDownPaymentMinor,
  }
  return { checks, ready: Object.values(checks).every(Boolean) }
}
