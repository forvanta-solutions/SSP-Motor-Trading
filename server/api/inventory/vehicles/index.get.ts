import { and, asc, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { branches } from '../../../../database/schema/branches'
import { vehicleAllocations } from '../../../../database/schema/vehicle-allocations'
import { vehicleApprovedPrices } from '../../../../database/schema/vehicle-approved-prices'
import { vehicleImports } from '../../../../database/schema/vehicle-imports'
import { vehiclePhotos } from '../../../../database/schema/vehicle-photos'
import { vehicles } from '../../../../database/schema/vehicles'
import { vehicleSaleFinancialStatus } from '../../../services/sales/sale-financial-status'
import { requireLocalRole } from '../../../utils/local-role-guard'

const pageSize = 25
const pageSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000))
const searchSchema = z.string().trim().max(100)
const branchSchema = z.uuid().optional()
const purposeSchema = z.enum(['quotation', 'sale']).optional()
const sortSchema = z.enum(['reference-asc', 'reference-desc', 'vehicle-asc'])
const sortOrders = {
  'reference-asc': [asc(vehicles.reference)],
  'reference-desc': [desc(vehicles.reference)],
  'vehicle-asc': [asc(sql`lower(${vehicles.make})`), asc(sql`lower(${vehicles.model})`), asc(vehicles.reference)],
}

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const query = getQuery(event)
  const page = pageSchema.safeParse(query.page ?? '1')
  const search = searchSchema.safeParse(query.search ?? '')
  const sort = sortSchema.safeParse(query.sort ?? 'reference-asc')
  const branch = branchSchema.safeParse(query.branchId)
  const purpose = purposeSchema.safeParse(query.purpose)
  if (!page.success || !search.success || !sort.success || !branch.success || !purpose.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid inventory list parameters' })
  }

  const term = search.data.toLowerCase()
  const forSale = purpose.data === 'sale'
  if (forSale && session.role === 'staff') {
    throw createError({ statusCode: 403, statusMessage: 'Sale vehicle lookup requires CEO or Manager access' })
  }
  if (forSale) setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const latestPrice = sql<number | null>`(
    SELECT amount_minor FROM ${vehicleApprovedPrices}
    WHERE vehicle_id = ${vehicles.id}
    ORDER BY vehicle_version DESC LIMIT 1
  )`

  const rows = await db.select({
    id: vehicles.id,
    reference: vehicles.reference,
    make: vehicles.make,
    model: vehicles.model,
    grade: vehicles.grade,
    manufactureYear: vehicles.manufactureYear,
    mileageKm: vehicles.mileageKm,
    condition: vehicles.condition,
    published: sql<number>`CASE WHEN ${vehicles.publishedAt} IS NULL THEN 0 ELSE 1 END`,
    restriction: vehicles.availabilityRestriction,
    allocated: sql<number>`EXISTS (SELECT 1 FROM ${vehicleAllocations} WHERE ${vehicleAllocations.vehicleId} = ${vehicles.id})`,
    listPriceMinor: purpose.data ? sql<null>`NULL` : latestPrice,
    thumbnailPhotoId: purpose.data ? sql<null>`NULL` : sql<string | null>`(
      SELECT ${vehiclePhotos.id} FROM ${vehiclePhotos} WHERE ${vehiclePhotos.vehicleId} = ${vehicles.id}
      ORDER BY ${vehiclePhotos.position} LIMIT 1
    )`,
    branch: branches.name,
    approvedPriceMinor: forSale ? latestPrice : sql<null>`NULL`,
    saleFinancialStatus: purpose.data ? sql<null>`NULL` : vehicleSaleFinancialStatus(sql`${vehicles.id}`),
    canReserve: sql<number>`CASE WHEN ${vehicles.availabilityRestriction} IS NULL
      AND ${latestPrice} IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM ${vehicleAllocations} WHERE ${vehicleAllocations.vehicleId} = ${vehicles.id})
      THEN 1 ELSE 0 END`,
  }).from(vehicles)
    .innerJoin(branches, eq(vehicles.branchId, branches.id))
    .where(and(branch.data ? eq(vehicles.branchId, branch.data) : undefined, term ? sql`
      instr(lower(${vehicles.reference}), ${term}) > 0
      OR instr(lower(${vehicles.make} || ' ' || ${vehicles.model}), ${term}) > 0
    ` : undefined, purpose.data === 'quotation' ? sql`
      ${vehicles.availabilityRestriction} IS NOT 'archived'
      AND NOT EXISTS (
        SELECT 1 FROM ${vehicleImports} WHERE ${vehicleImports.vehicleId} = ${vehicles.id}
          AND ${vehicleImports.type} = 'customer_specific' AND ${vehicleImports.releasedAt} IS NULL
      )
    ` : undefined, forSale ? sql`
      ${vehicles.availabilityRestriction} IS NULL AND ${latestPrice} IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM ${vehicleAllocations} WHERE ${vehicleAllocations.vehicleId} = ${vehicles.id})
    ` : undefined))
    .orderBy(...sortOrders[sort.data])
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  // Stock counts for the inventory overview; only the plain list view needs them.
  const summary = purpose.data ? null : await db.select({
    restriction: vehicles.availabilityRestriction,
    published: sql<number>`CASE WHEN ${vehicles.publishedAt} IS NULL THEN 0 ELSE 1 END`,
    allocated: sql<number>`EXISTS (SELECT 1 FROM ${vehicleAllocations} WHERE ${vehicleAllocations.vehicleId} = ${vehicles.id})`,
    saleStatus: vehicleSaleFinancialStatus(sql`${vehicles.id}`),
  }).from(vehicles).all().then(all => {
    const counts = { total: all.length, available: 0, reserved: 0, saleInProgress: 0, sold: 0, handedOver: 0, archived: 0, published: 0, draft: 0 }
    for (const vehicle of all) {
      if (vehicle.published) counts.published++
      else counts.draft++
      if (vehicle.restriction === 'archived') counts.archived++
      else if (vehicle.saleStatus === 'handed_over') counts.handedOver++
      else if (vehicle.saleStatus === 'sold') counts.sold++
      else if (vehicle.saleStatus === 'sale_in_progress') counts.saleInProgress++
      else if (vehicle.allocated) counts.reserved++
      else if (!vehicle.restriction) counts.available++
    }
    return counts
  })

  return { vehicles: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize, summary }
})
