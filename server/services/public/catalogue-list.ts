import type { drizzle } from 'drizzle-orm/d1'

type Database = ReturnType<typeof drizzle>

type AvailabilityFields = {
  branchArrivedAt: number | null
  customsClearedAt: number | null
  importType: string | null
  allocationType: string | null
}

export function publicVehicleAvailability(row: AvailabilityFields) {
  if (row.allocationType === 'reservation') return 'reserved' as const
  if (row.allocationType === 'sale') return 'unavailable' as const
  if (row.branchArrivedAt === null || (row.importType === 'company_stock' && row.customsClearedAt === null)) {
    return 'coming_soon' as const
  }
  return 'available' as const
}

// Keep every public vehicle read behind the same publication and privacy rules.
export const publicVehicleEligibilitySql = `
  vehicle.published_at IS NOT NULL
  AND vehicle.availability_restriction IS NULL
  AND EXISTS (SELECT 1 FROM vehicle_approved_prices WHERE vehicle_id = vehicle.id)
  AND NOT EXISTS (SELECT 1 FROM vehicle_imports AS private_import
    WHERE private_import.vehicle_id = vehicle.id
      AND private_import.type = 'customer_specific' AND private_import.released_at IS NULL)
`

type CatalogueRow = {
  reference: string
  make: string
  model: string
  manufactureYear: number | null
  fuelType: string | null
  transmission: string | null
  listingTitle: string | null
  listingDescription: string | null
  priceMinor: number
  branchArrivedAt: number | null
  customsClearedAt: number | null
  importType: string | null
  allocationType: string | null
  thumbnailId: string | null
}

export async function listPublicCatalogue(db: Database, page: number, search: string) {
  const term = `%${search.toLowerCase().replace(/[\\%_]/g, '\\$&')}%`
  const result = await db.$client.prepare(`
    SELECT vehicle.reference, vehicle.make, vehicle.model,
      vehicle.manufacture_year AS manufactureYear, vehicle.fuel_type AS fuelType,
      vehicle.transmission, vehicle.listing_title AS listingTitle,
      vehicle.listing_description AS listingDescription,
      vehicle.branch_arrived_at AS branchArrivedAt,
      vehicle.customs_cleared_at AS customsClearedAt,
      stock_import.type AS importType, allocation.owner_type AS allocationType,
      (SELECT id FROM vehicle_photos WHERE vehicle_id = vehicle.id ORDER BY position LIMIT 1) AS thumbnailId,
      (SELECT amount_minor FROM vehicle_approved_prices
        WHERE vehicle_id = vehicle.id ORDER BY vehicle_version DESC LIMIT 1) AS priceMinor
    FROM vehicles AS vehicle
    LEFT JOIN vehicle_imports AS stock_import
      ON stock_import.vehicle_id = vehicle.id AND stock_import.type = 'company_stock'
    LEFT JOIN vehicle_allocations AS allocation ON allocation.vehicle_id = vehicle.id
    WHERE ${publicVehicleEligibilitySql}
      AND (lower(vehicle.make || ' ' || vehicle.model) LIKE ? ESCAPE '\\'
        OR lower(COALESCE(vehicle.listing_title, '')) LIKE ? ESCAPE '\\')
    ORDER BY vehicle.published_at DESC, vehicle.reference DESC
    LIMIT 13 OFFSET ?
  `).bind(term, term, (page - 1) * 12).all<CatalogueRow>()
  const rows = result.results
  return {
    vehicles: rows.slice(0, 12).map((row) => ({
      reference: row.reference,
      make: row.make,
      model: row.model,
      manufactureYear: row.manufactureYear,
      fuelType: row.fuelType,
      transmission: row.transmission,
      thumbnailId: row.thumbnailId,
      title: row.listingTitle || `${row.make} ${row.model}`,
      description: row.listingDescription,
      priceMinor: row.priceMinor,
      availability: publicVehicleAvailability(row),
    })),
    hasNextPage: rows.length > 12,
  }
}
