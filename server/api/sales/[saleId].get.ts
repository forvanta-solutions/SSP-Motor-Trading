import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { businessAuditEvents } from '../../../database/schema/business-audit-events'
import { customers } from '../../../database/schema/customers'
import { sales } from '../../../database/schema/sales'
import { users } from '../../../database/schema/users'
import { vehicleApprovedPrices } from '../../../database/schema/vehicle-approved-prices'
import { vehicles } from '../../../database/schema/vehicles'
import { saleDraftStatusAt } from '../../services/sales/sale-draft-status'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const sale = await db.select({
    id: sales.id,
    reference: sales.reference,
    status: saleDraftStatusAt(Date.now()),
    expiresAt: sales.expiresAt,
    createdByRole: sales.createdByRole,
    customerName: customers.name,
    customerReference: customers.reference,
    vehicleReference: vehicles.reference,
    vehicleMake: vehicles.make,
    vehicleModel: vehicles.model,
    representativeName: users.name,
    approvedVehiclePriceMinor: vehicleApprovedPrices.amountMinor,
    sellingPriceMinor: sales.sellingPriceMinor,
    downPaymentMinor: sales.downPaymentMinor,
    finalSettlementSource: sales.finalSettlementSource,
    cancellationReason: sql<string | null>`(
      SELECT reason FROM ${businessAuditEvents} AS cancellation
      WHERE cancellation.entity_type = 'sale' AND cancellation.entity_id = ${sales.id}
        AND cancellation.action = 'cancel_draft'
      ORDER BY cancellation.occurred_at DESC LIMIT 1
    )`,
  }).from(sales)
    .innerJoin(customers, eq(customers.id, sales.customerId))
    .innerJoin(vehicles, eq(vehicles.id, sales.vehicleId))
    .innerJoin(vehicleApprovedPrices, eq(vehicleApprovedPrices.id, sales.approvedVehiclePriceId))
    .leftJoin(users, eq(users.id, sales.representativeId))
    .where(eq(sales.id, id.data))
    .get()
  if (!sale) throw createError({ statusCode: 404, statusMessage: 'Sale not found' })

  return {
    ...sale,
    finalBalanceMinor: sale.sellingPriceMinor - sale.downPaymentMinor,
    requiresNegotiatedPriceApproval: sale.sellingPriceMinor !== sale.approvedVehiclePriceMinor,
  }
})
