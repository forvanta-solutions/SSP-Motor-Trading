import { sql } from 'drizzle-orm'
import type { SQL } from 'drizzle-orm'
import { saleVerifiedPaymentTotalsQuerySql } from './sale-verified-payment-totals'

export type SaleFinancialStatus = 'sale_in_progress' | 'sold' | 'handed_over'

// Reuse the verified ledger totals so refunds, corrections and revisions immediately change sold eligibility.
export function vehicleSaleFinancialStatus(vehicleId: SQL): SQL<SaleFinancialStatus | null> {
  return sql<SaleFinancialStatus | null>`(
    SELECT CASE WHEN EXISTS (
      SELECT 1 FROM sale_handovers AS handover
      JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
      WHERE handover.sale_id = allocated_sale.id
    ) THEN 'handed_over'
    WHEN EXISTS (SELECT 1 FROM sale_confirmations WHERE sale_id = allocated_sale.id)
      AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = allocated_sale.id)
      AND EXISTS (
        WITH payment_scope (sale_id) AS (SELECT allocated_sale.id), totals AS (
          WITH ${sql.raw(saleVerifiedPaymentTotalsQuerySql)}
        )
        SELECT 1 FROM totals
        WHERE totals.totalMinor = allocated_sale.selling_price_minor
          AND totals.advanceMinor = COALESCE(allocated_sale.advance_minor, 0)
          AND totals.downPaymentMinor = allocated_sale.down_payment_minor
          AND totals.finalBalanceMinor = allocated_sale.selling_price_minor
            - COALESCE(allocated_sale.advance_minor, 0) - allocated_sale.down_payment_minor
      ) THEN 'sold' ELSE 'sale_in_progress' END
    FROM vehicle_allocations AS allocation
    JOIN sales AS allocated_sale ON allocated_sale.id = allocation.owner_id AND allocated_sale.vehicle_id = allocation.vehicle_id
    WHERE allocation.vehicle_id = ${vehicleId} AND allocation.owner_type = 'sale'
      AND allocated_sale.status = 'draft'
      AND (allocated_sale.expires_at IS NULL OR allocated_sale.expires_at > ${Date.now()}
        OR EXISTS (SELECT 1 FROM sale_confirmations WHERE sale_id = allocated_sale.id))
  )`
}
