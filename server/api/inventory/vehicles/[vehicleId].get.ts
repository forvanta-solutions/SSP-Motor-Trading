import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { branches } from '../../../../database/schema/branches'
import { vehicleApprovedPrices } from '../../../../database/schema/vehicle-approved-prices'
import { vehicleImports } from '../../../../database/schema/vehicle-imports'
import { vehicles } from '../../../../database/schema/vehicles'
import { vehicleSaleFinancialStatus } from '../../../services/sales/sale-financial-status'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle ID' })
  }

  const vehicle = await db.select({
    reference: vehicles.reference,
    make: vehicles.make,
    model: vehicles.model,
    grade: vehicles.grade,
    chassis: vehicles.chassis,
    registration: vehicles.registration,
    manufactureYear: vehicles.manufactureYear,
    firstRegistrationYear: vehicles.firstRegistrationYear,
    category: vehicles.category,
    bodyType: vehicles.bodyType,
    exteriorColor: vehicles.exteriorColor,
    interiorColor: vehicles.interiorColor,
    fuelType: vehicles.fuelType,
    transmission: vehicles.transmission,
    engineCapacityCc: vehicles.engineCapacityCc,
    mileageKm: vehicles.mileageKm,
    drivetrain: vehicles.drivetrain,
    seatCount: vehicles.seatCount,
    batteryCapacityKwh: vehicles.batteryCapacityKwh,
    electricRangeKm: vehicles.electricRangeKm,
    condition: vehicles.condition,
    originCountry: vehicles.originCountry,
    auctionGrade: vehicles.auctionGrade,
    hasAuctionSheet: sql<boolean>`${vehicles.auctionSheetObjectKey} IS NOT NULL`.mapWith(Boolean),
    listingTitle: vehicles.listingTitle,
    listingDescription: vehicles.listingDescription,
    listingFeatures: vehicles.listingFeatures,
    negotiable: vehicles.negotiable,
    internalVideoUrl: vehicles.internalVideoUrl,
    branchArrivedAt: vehicles.branchArrivedAt,
    customsClearedAt: vehicles.customsClearedAt,
    requiresCustomsClearance: sql<boolean>`EXISTS (
      SELECT 1 FROM ${vehicleImports} WHERE ${vehicleImports.vehicleId} = ${vehicles.id}
    )`.mapWith(Boolean),
    importOnHold: sql<boolean>`EXISTS (
      SELECT 1 FROM ${vehicleImports}
      WHERE ${vehicleImports.vehicleId} = ${vehicles.id} AND ${vehicleImports.heldAt} IS NOT NULL
    )`.mapWith(Boolean),
    importCancelled: sql<boolean>`EXISTS (
      SELECT 1 FROM ${vehicleImports}
      WHERE ${vehicleImports.vehicleId} = ${vehicles.id} AND ${vehicleImports.cancelledAt} IS NOT NULL
    )`.mapWith(Boolean),
    version: vehicles.version,
    publishedAt: vehicles.publishedAt,
    availabilityRestriction: vehicles.availabilityRestriction,
    saleFinancialStatus: vehicleSaleFinancialStatus(sql`${vehicles.id}`),
    approvedPriceMinor: sql<number | null>`(
      SELECT price.amount_minor FROM ${vehicleApprovedPrices} AS price
      WHERE price.vehicle_id = ${vehicles.id}
      ORDER BY price.vehicle_version DESC LIMIT 1
    )`,
    branchId: vehicles.branchId,
    branch: branches.name,
  }).from(vehicles)
    .innerJoin(branches, eq(vehicles.branchId, branches.id))
    .where(eq(vehicles.id, id.data))
    .get()

  if (!vehicle) {
    throw createError({ statusCode: 404, statusMessage: 'Vehicle not found' })
  }

  return vehicle
})
