// Use inside a query over the unaliased vehicle_imports table.
export const importAdvanceCollectionSql = `(
  vehicle_imports.type = 'customer_specific' AND vehicle_imports.cancelled_at IS NULL
  AND vehicle_imports.released_at IS NULL AND (
    vehicle_imports.status = 'confirmed'
    OR (vehicle_imports.status = 'purchased' AND EXISTS (
      SELECT 1 FROM vehicle_allocations AS allocation
      WHERE allocation.vehicle_id = vehicle_imports.vehicle_id AND (
        (allocation.owner_type = 'customer-import' AND allocation.owner_id = vehicle_imports.id)
        OR (allocation.owner_type = 'sale' AND EXISTS (
          SELECT 1 FROM sales
          WHERE sales.id = allocation.owner_id AND sales.import_id = vehicle_imports.id
            AND sales.status = 'draft'
            AND NOT EXISTS (SELECT 1 FROM sale_cancellation_authorizations WHERE sale_id = sales.id)
        ))
      )
    ))
  )
)`

// Once a sale is confirmed, collect down payments against that sale's ledger.
export const importDownPaymentCollectionSql = `NOT EXISTS (
  SELECT 1 FROM sales JOIN sale_confirmations ON sale_confirmations.sale_id = sales.id
  WHERE sales.import_id = vehicle_imports.id AND sales.status = 'draft'
)`

// Review existing installments during cancellation so received funds can be refunded.
export const importPaymentReviewSql = `(${importAdvanceCollectionSql} OR (
  vehicle_imports.type = 'customer_specific' AND vehicle_imports.status IN ('confirmed', 'purchased')
  AND vehicle_imports.cancelled_at IS NOT NULL AND vehicle_imports.released_at IS NULL
))`
