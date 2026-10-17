import { z } from 'zod'
import { decideVehiclePriceProposal } from '../../../../../../services/inventory/decide-vehicle-price-proposal'
import { requireLocalRole } from '../../../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../../../utils/read-auth-json'
import { createValidationError } from '../../../../../../utils/validation-error'

const decisionSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  decision: z.enum(['approved', 'rejected']),
  reason: z.string().trim().min(1).max(500),
})

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const vehicleId = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  const proposalId = z.uuid().safeParse(getRouterParam(event, 'proposalId'))
  if (!vehicleId.success || !proposalId.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle or proposal ID' })
  }

  const input = decisionSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('inventory.decidePriceProposal', input.error, {
      version: 'Reload the vehicle and try again.',
      decision: 'Choose whether to approve or reject the proposal.',
      reason: 'Enter a reason of up to 500 characters.',
    })
  }

  const result = await decideVehiclePriceProposal(db, session.id, vehicleId.data, proposalId.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Proposal unavailable or vehicle changed. Reload and review the proposal.' })
  }

  return result
})
