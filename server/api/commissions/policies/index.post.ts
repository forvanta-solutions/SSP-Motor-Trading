import { commissionPolicySchema } from '../../../../shared/validation/commission-policy'
import { createCommissionPolicy } from '../../../services/commissions/create-commission-policy'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const input = commissionPolicySchema.safeParse(await readAuthJson(event, 16_384))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Enter an effective date and continuous commission brackets' })
  const result = await createCommissionPolicy(db, session.id, input.data)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'The effective date already has a policy or the session changed' })
  setResponseStatus(event, 201)
  return result
})
