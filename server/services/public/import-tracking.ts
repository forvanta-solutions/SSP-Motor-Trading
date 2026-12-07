import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

type TrackingRow = {
  reference: string
  make: string | null
  model: string | null
  manufactureYear: number | null
  confirmed: number
  purchased: number
  billOfLadingApproved: number
  shipped: number
  arrivedInSriLanka: number
  customsCleared: number
  branchArrived: number
}

const milestones = [
  ['confirmed', 'Import order confirmed'],
  ['purchased', 'Vehicle purchased'],
  ['billOfLadingApproved', 'Shipping document approved'],
  ['shipped', 'Vehicle shipped'],
  ['arrivedInSriLanka', 'Arrived in Sri Lanka'],
  ['customsCleared', 'Customs cleared'],
  ['branchArrived', 'Arrived at SSP branch'],
] as const

export async function readPublicImportTracking(db: Database, reference: string, phone: string) {
  const row = await db.$client.prepare(`
    SELECT import_order.reference, vehicle.make, vehicle.model,
      vehicle.manufacture_year AS manufactureYear,
      1 AS confirmed,
      (import_order.purchased_at IS NOT NULL) AS purchased,
      (import_order.bill_of_lading_approved_at IS NOT NULL) AS billOfLadingApproved,
      (shipment.shipped_at IS NOT NULL) AS shipped,
      (shipment.arrived_in_sri_lanka_at IS NOT NULL) AS arrivedInSriLanka,
      (vehicle.customs_cleared_at IS NOT NULL) AS customsCleared,
      (vehicle.branch_arrived_at IS NOT NULL) AS branchArrived
    FROM vehicle_imports AS import_order
    JOIN customer_import_terms AS terms ON terms.import_id = import_order.id
    JOIN customers AS customer ON customer.id = terms.customer_id
    LEFT JOIN vehicles AS vehicle ON vehicle.id = import_order.vehicle_id
    LEFT JOIN import_shipments AS shipment ON shipment.import_id = import_order.id
    WHERE import_order.reference = ? AND customer.phone = ?
      AND import_order.type = 'customer_specific'
      AND import_order.status IN ('confirmed', 'purchased')
      AND import_order.cancelled_at IS NULL AND import_order.released_at IS NULL
      AND import_order.tracking_revoked_at IS NULL
    LIMIT 1
  `).bind(reference, phone).first<TrackingRow>()
  if (!row) return null

  return {
    reference: row.reference,
    vehicle: row.make && row.model
      ? { make: row.make, model: row.model, manufactureYear: row.manufactureYear }
      : null,
    milestones: milestones.filter(([key]) => row[key] === 1).map(([, label]) => label),
  }
}
