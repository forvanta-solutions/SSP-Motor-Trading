import { and, eq, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/d1'
import { commissionPolicies } from '../../../database/schema/commission-policies'
import { commissionPayoutApprovals } from '../../../database/schema/commission-payout-approvals'
import { inactiveCommissionEntitlements } from '../../../database/schema/inactive-commission-entitlements'
import { saleConfirmations } from '../../../database/schema/sale-confirmations'
import { sales } from '../../../database/schema/sales'
import { users } from '../../../database/schema/users'
import { calculateCommissionMinor } from '../../../shared/money/commission'

export async function readSaleCommission(db: ReturnType<typeof drizzle>, saleId: string) {
  const row = await db.select({
    representativeId: sales.representativeId,
    policyId: commissionPolicies.id,
    representativeName: users.name,
    representativeDisabledAt: users.disabledAt,
    sellingPriceMinor: sales.sellingPriceMinor,
    policyVersion: commissionPolicies.version,
    brackets: commissionPolicies.brackets,
    entitlementDecision: inactiveCommissionEntitlements.decision,
    approvedAmountMinor: commissionPayoutApprovals.approvedAmountMinor,
    completed: sql<boolean>`EXISTS (
      SELECT 1 FROM sale_handovers AS handover
      JOIN sale_handover_completions AS completion ON completion.handover_id = handover.id
      WHERE handover.sale_id = ${sales.id}
    )`.mapWith(Boolean),
  }).from(sales)
    .innerJoin(saleConfirmations, eq(saleConfirmations.saleId, sales.id))
    .innerJoin(commissionPolicies, eq(commissionPolicies.id, saleConfirmations.commissionPolicyId))
    .innerJoin(users, eq(users.id, sales.representativeId))
    .leftJoin(inactiveCommissionEntitlements, and(
      eq(inactiveCommissionEntitlements.saleId, sales.id),
      eq(inactiveCommissionEntitlements.representativeId, users.id),
    ))
    .leftJoin(commissionPayoutApprovals, eq(commissionPayoutApprovals.saleId, sales.id))
    .where(and(eq(sales.id, saleId), eq(sales.status, 'draft')))
    .get()
  if (!row) return null
  return {
    representativeId: row.representativeId,
    policyId: row.policyId,
    sellingPriceMinor: row.sellingPriceMinor,
    representativeName: row.representativeName,
    policyVersion: row.policyVersion,
    amountMinor: calculateCommissionMinor(row.sellingPriceMinor, row.brackets),
    approvedAmountMinor: row.approvedAmountMinor,
    status: !row.completed ? 'estimated' as const
      : row.entitlementDecision === 'reject' ? 'not_earned' as const
        : row.entitlementDecision === 'preserve' || row.representativeDisabledAt === null
          ? 'earned' as const : 'inactive_entitlement_pending' as const,
  }
}
