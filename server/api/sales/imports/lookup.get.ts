import { and, eq, sql } from 'drizzle-orm'
import { customerImportFinalPrices } from '../../../../database/schema/customer-import-final-prices'
import { customerImportTerms } from '../../../../database/schema/customer-import-terms'
import { customers } from '../../../../database/schema/customers'
import { sales } from '../../../../database/schema/sales'
import { vehicleAllocations } from '../../../../database/schema/vehicle-allocations'
import { vehicleImports } from '../../../../database/schema/vehicle-imports'
import { vehicles } from '../../../../database/schema/vehicles'
import { linkedImportSaleLookupSchema } from '../../../../shared/validation/sale'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const query = linkedImportSaleLookupSchema.safeParse(getQuery(event))
  if (!query.success) throw createError({ statusCode: 400, statusMessage: 'Provide a valid import reference' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const order = await db.select({
    id: vehicleImports.id,
    version: vehicleImports.version,
    reference: vehicleImports.reference,
    customerName: customers.name,
    customerReference: customers.reference,
    vehicleReference: vehicles.reference,
    finalPriceMinor: customerImportFinalPrices.amountMinor,
    advanceMinor: customerImportTerms.advanceMinor,
    downPaymentMinor: customerImportTerms.downPaymentMinor,
    finalSettlementSource: customerImportTerms.finalSettlementSource,
    saleId: sales.id,
    saleReference: sales.reference,
    canCreate: sql<boolean>`
      ${vehicleImports.heldAt} IS NULL AND ${customers.archivedAt} IS NULL
      AND ${vehicles.customsClearedAt} IS NOT NULL AND ${vehicles.branchArrivedAt} IS NOT NULL
      AND ${vehicles.customsClearedAt} <= ${vehicles.branchArrivedAt} AND ${vehicles.branchArrivedAt} <= ${Date.now()}
      AND ${customerImportTerms.downPaymentMinor} <= ${customerImportFinalPrices.amountMinor} - ${customerImportTerms.advanceMinor}
      AND EXISTS (
        SELECT 1 FROM ${vehicleAllocations}
        WHERE ${vehicleAllocations.vehicleId} = ${vehicles.id}
          AND ${vehicleAllocations.ownerType} = 'customer-import' AND ${vehicleAllocations.ownerId} = ${vehicleImports.id}
      )
    `.mapWith(Boolean),
  }).from(vehicleImports)
    .innerJoin(customerImportTerms, eq(customerImportTerms.importId, vehicleImports.id))
    .innerJoin(customerImportFinalPrices, eq(customerImportFinalPrices.importId, vehicleImports.id))
    .innerJoin(customers, eq(customers.id, customerImportTerms.customerId))
    .innerJoin(vehicles, eq(vehicles.id, vehicleImports.vehicleId))
    .leftJoin(sales, and(eq(sales.importId, vehicleImports.id), eq(sales.status, 'draft')))
    .where(and(
      eq(vehicleImports.reference, query.data.reference),
      eq(vehicleImports.type, 'customer_specific'),
      eq(vehicleImports.status, 'purchased'),
      sql`${vehicleImports.cancelledAt} IS NULL AND ${vehicleImports.releasedAt} IS NULL`,
    ))
    .get()
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Purchased customer import with an approved final price not found' })

  return {
    ...order,
    plannedFinalMinor: order.finalPriceMinor - order.advanceMinor - order.downPaymentMinor,
  }
})
