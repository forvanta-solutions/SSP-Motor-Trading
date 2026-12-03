import { z } from 'zod'
import { decideCommissionRecoveryRepayment } from '../../../../../../services/commissions/decide-commission-recovery-repayment'
import { requireLocalRole } from '../../../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../../../utils/read-auth-json'
import { decideCommissionRecoveryRepaymentSchema } from '../../../../../../../shared/validation/commission-recovery-repayment'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const recoveryId = z.uuid().safeParse(getRouterParam(event, 'recoveryId'))
  const repaymentId = z.uuid().safeParse(getRouterParam(event, 'repaymentId'))
  const input = decideCommissionRecoveryRepaymentSchema.safeParse(await readAuthJson(event))
  if (!recoveryId.success || !repaymentId.success || !input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Check repayment decision details' })
  }
  if (!await decideCommissionRecoveryRepayment(
    db, session.id, recoveryId.data, repaymentId.data, input.data,
  )) {
    throw createError({ statusCode: 409, statusMessage: 'Repayment is no longer eligible for this decision' })
  }
  setResponseStatus(event, 204)
  return null
})
