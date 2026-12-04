import type { drizzle } from 'drizzle-orm/d1'
import { publicVehicleAvailability, publicVehicleEligibilitySql } from './catalogue-list'
import { readPublicSaleStatuses } from './catalogue-availability'

type Database = ReturnType<typeof drizzle>

type DetailRow = {
  id: string
  reference: string
  make: string
  model: string
  grade: string | null
  manufactureYear: number | null
  category: string | null
  bodyType: string | null
  exteriorColor: string | null
  fuelType: string | null
  transmission: string | null
  mileageKm: number | null
  seatCount: number | null
  listingTitle: string | null
  listingDescription: string | null
  listingFeatures: string | null
  negotiable: number
  priceMinor: number
  branchArrivedAt: number | null
  customsClearedAt: number | null
  importType: string | null
  allocationType: string | null
}

export async function readPublicVehicle(db: Database, reference: string) {
  const row = await db.$client.prepare(`
    SELECT vehicle.id, vehicle.reference, vehicle.make, vehicle.model, vehicle.grade,
      vehicle.manufacture_year AS manufactureYear, vehicle.category,
      vehicle.body_type AS bodyType, vehicle.exterior_color AS exteriorColor,
      vehicle.fuel_type AS fuelType, vehicle.transmission, vehicle.mileage_km AS mileageKm,
      vehicle.seat_count AS seatCount, vehicle.listing_title AS listingTitle,
      vehicle.listing_description AS listingDescription, vehicle.listing_features AS listingFeatures,
      vehicle.negotiable, vehicle.branch_arrived_at AS branchArrivedAt,
      vehicle.customs_cleared_at AS customsClearedAt,
      stock_import.type AS importType, allocation.owner_type AS allocationType,
      (SELECT amount_minor FROM vehicle_approved_prices
        WHERE vehicle_id = vehicle.id ORDER BY vehicle_version DESC LIMIT 1) AS priceMinor
    FROM vehicles AS vehicle
    LEFT JOIN vehicle_imports AS stock_import
      ON stock_import.vehicle_id = vehicle.id AND stock_import.type = 'company_stock'
    LEFT JOIN vehicle_allocations AS allocation ON allocation.vehicle_id = vehicle.id
    WHERE vehicle.reference = ? AND ${publicVehicleEligibilitySql}
  `).bind(reference).first<DetailRow>()
  if (!row) return null
  const saleStatuses = await readPublicSaleStatuses(db, row.allocationType === 'sale' ? [row.id] : [])
  const photos = await db.$client.prepare(`
    SELECT photo.id FROM vehicle_photos AS photo
    JOIN vehicles AS vehicle ON vehicle.id = photo.vehicle_id
    WHERE vehicle.reference = ? AND ${publicVehicleEligibilitySql}
    ORDER BY photo.position LIMIT 10
  `).bind(reference).all<{ id: string }>()
  let features: string[] = []
  if (row.listingFeatures) {
    try {
      const parsed: unknown = JSON.parse(row.listingFeatures)
      if (Array.isArray(parsed)) features = parsed.filter((item): item is string => typeof item === 'string')
    } catch { /* Ignore malformed optional listing content. */ }
  }
  return {
    reference: row.reference,
    title: row.listingTitle || `${row.make} ${row.model}`,
    description: row.listingDescription,
    make: row.make,
    model: row.model,
    grade: row.grade,
    manufactureYear: row.manufactureYear,
    category: row.category,
    bodyType: row.bodyType,
    exteriorColor: row.exteriorColor,
    fuelType: row.fuelType,
    transmission: row.transmission,
    mileageKm: row.mileageKm,
    seatCount: row.seatCount,
    features,
    negotiable: row.negotiable === 1,
    priceMinor: row.priceMinor,
    availability: publicVehicleAvailability({ ...row, saleStatus: saleStatuses.get(row.id) }),
    photoIds: (photos.results as { id: string }[]).map(photo => photo.id),
  }
}
