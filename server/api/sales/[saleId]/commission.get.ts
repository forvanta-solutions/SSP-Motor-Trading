import { z } from 'zod'
import { readSaleCommission } from '../../../services/commissions/read-sale-commission'
import { requireLocalRole } from '../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'representative'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const commission = await readSaleCommission(db, id.data)
  if (!commission || (session.role === 'representative' && commission.representativeId !== session.userId)) {
    throw createError({ statusCode: 404, statusMessage: 'Commission not found' })
  }
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return {
    representativeName: commission.representativeName,
    policyVersion: commission.policyVersion,
    amountMinor: commission.amountMinor,
    approvedAmountMinor: commission.approvedAmountMinor,
    status: commission.status,
  }
})
