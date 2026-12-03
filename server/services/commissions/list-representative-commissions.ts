import { and, desc, eq, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { sales } from '../../../database/schema/sales'
import { vehicles } from '../../../database/schema/vehicles'
import { readSaleCommission } from './read-sale-commission'

const pageSize = 25

export async function listRepresentativeCommissions(
  db: ReturnType<typeof drizzle>, representativeId: string, page: number,
) {
  const rows = await db.select({
    id: sales.id,
    saleReference: sales.reference,
    vehicleMake: vehicles.make,
    vehicleModel: vehicles.model,
    payoutStatus: sql<string | null>`(
      SELECT payout.status FROM commission_payouts AS payout
      WHERE payout.sale_id = ${sales.id}
      ORDER BY payout.recorded_at DESC, payout.id DESC LIMIT 1
    )`,
    recoveryAmountMinor: sql<number>`COALESCE((
      SELECT SUM(recovery.amount_minor)
      FROM commission_recoveries AS recovery
      JOIN commission_payouts AS payout ON payout.id = recovery.payout_id
      WHERE payout.sale_id = ${sales.id} AND payout.status = 'verified'
    ), 0)`,
    repaidMinor: sql<number>`COALESCE((
      SELECT SUM(repayment.amount_minor)
      FROM commission_recovery_repayments AS repayment
      JOIN commission_recoveries AS recovery ON recovery.id = repayment.recovery_id
      JOIN commission_payouts AS payout ON payout.id = recovery.payout_id
      WHERE payout.sale_id = ${sales.id} AND payout.status = 'verified'
        AND repayment.status = 'verified'
    ), 0)`,
  }).from(sales)
    .innerJoin(vehicles, eq(vehicles.id, sales.vehicleId))
    .where(and(eq(sales.representativeId, representativeId), eq(sales.status, 'draft')))
    .orderBy(desc(sales.createdAt), desc(sales.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize)

  const commissions = await Promise.all(rows.slice(0, pageSize).map(async row => {
    const commission = await readSaleCommission(db, row.id)
    if (!commission || commission.representativeId !== representativeId) return null
    return {
      saleReference: row.saleReference,
      vehicle: `${row.vehicleMake} ${row.vehicleModel}`,
      policyVersion: commission.policyVersion,
      amountMinor: commission.amountMinor,
      status: commission.status,
      payoutStatus: row.payoutStatus,
      recoveryAmountMinor: row.recoveryAmountMinor,
      repaidMinor: row.repaidMinor,
    }
  }))
  return { commissions: commissions.filter(item => item !== null), hasNextPage: rows.length > pageSize }
}
