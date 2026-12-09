import { eq, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { commissionPolicies } from '../../../database/schema/commission-policies'
import { inactiveCommissionEntitlements } from '../../../database/schema/inactive-commission-entitlements'
import { saleConfirmations } from '../../../database/schema/sale-confirmations'
import { saleHandoverCompletions } from '../../../database/schema/sale-handover-completions'
import { saleHandovers } from '../../../database/schema/sale-handovers'
import { sales } from '../../../database/schema/sales'
import { users } from '../../../database/schema/users'
import { calculateCommissionMinor } from '../../../shared/money/commission'

const pageSize = 25

export async function aggregateCorrectedEarnedCommissions(db: ReturnType<typeof drizzle>) {
  const rows = await db.select({
    representativeId: users.id,
    representativeName: users.name,
    disabledAt: users.disabledAt,
    entitlementDecision: inactiveCommissionEntitlements.decision,
    priceMinor: sales.sellingPriceMinor,
    brackets: commissionPolicies.brackets,
    recoveryMinor: sql<number>`COALESCE((
      SELECT SUM(recovery.amount_minor)
      FROM commission_recoveries AS recovery
      JOIN commission_payouts AS payout ON payout.id = recovery.payout_id
      WHERE payout.sale_id = ${sales.id} AND payout.status = 'verified'
    ), 0)`,
  }).from(sales)
    .innerJoin(saleConfirmations, eq(saleConfirmations.saleId, sales.id))
    .innerJoin(commissionPolicies, eq(commissionPolicies.id, saleConfirmations.commissionPolicyId))
    .innerJoin(saleHandovers, eq(saleHandovers.saleId, sales.id))
    .innerJoin(saleHandoverCompletions, eq(saleHandoverCompletions.handoverId, saleHandovers.id))
    .innerJoin(users, eq(users.id, sales.representativeId))
    .leftJoin(inactiveCommissionEntitlements, eq(inactiveCommissionEntitlements.saleId, sales.id))
    .where(eq(sales.status, 'draft'))

  const totals = new Map<string, { id: string, name: string, amountMinor: bigint }>()
  for (const row of rows) {
    if (row.entitlementDecision === 'reject' || (row.disabledAt !== null && row.entitlementDecision !== 'preserve')) continue
    const amountMinor = calculateCommissionMinor(row.priceMinor, row.brackets) - row.recoveryMinor
    if (amountMinor < 0) throw new Error('Commission recovery exceeds earned amount')
    const current = totals.get(row.representativeId)
    if (current) current.amountMinor += BigInt(amountMinor)
    else totals.set(row.representativeId, {
      id: row.representativeId, name: row.representativeName, amountMinor: BigInt(amountMinor),
    })
  }
  return [...totals.values()].sort((a, b) => a.amountMinor === b.amountMinor
    ? a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
    : a.amountMinor > b.amountMinor ? -1 : 1)
}

export async function listRepresentativeLeaderboard(db: ReturnType<typeof drizzle>, page: number) {
  const ranked = await aggregateCorrectedEarnedCommissions(db)
  const start = (page - 1) * pageSize
  return {
    leaders: ranked.slice(start, start + pageSize).map((entry, index) => ({
      rank: start + index + 1, name: entry.name, amountMinor: entry.amountMinor.toString(),
    })),
    hasNextPage: ranked.length > start + pageSize,
  }
}
