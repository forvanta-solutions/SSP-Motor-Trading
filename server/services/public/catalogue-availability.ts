import { inArray, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { vehicles } from '../../../database/schema/vehicles'
import { vehicleSaleFinancialStatus } from '../sales/sale-financial-status'
import type { SaleFinancialStatus } from '../sales/sale-financial-status'

type Database = ReturnType<typeof drizzle>

export async function readPublicSaleStatuses(db: Database, vehicleIds: string[]) {
  if (!vehicleIds.length) return new Map<string, SaleFinancialStatus>()
  const rows = await db.select({
    id: vehicles.id,
    status: vehicleSaleFinancialStatus(sql`${vehicles.id}`),
  }).from(vehicles).where(inArray(vehicles.id, vehicleIds))
  return new Map(rows.filter(row => row.status !== null)
    .map(row => [row.id, row.status as SaleFinancialStatus] as const))
}
