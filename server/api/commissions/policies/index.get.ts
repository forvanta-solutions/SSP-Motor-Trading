import { desc } from 'drizzle-orm'
import { commissionPolicies } from '../../../../database/schema/commission-policies'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo'])
  return await db.select({
    id: commissionPolicies.id,
    version: commissionPolicies.version,
    effectiveDate: commissionPolicies.effectiveDate,
    brackets: commissionPolicies.brackets,
  }).from(commissionPolicies).orderBy(desc(commissionPolicies.version)).limit(50)
})
