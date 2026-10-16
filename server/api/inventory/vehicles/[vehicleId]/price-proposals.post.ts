import { z } from 'zod'
import { vehiclePriceSchema } from '../../../../../shared/validation/vehicle-price'
import { proposeVehiclePrice } from '../../../../services/inventory/propose-vehicle-price'
import { requireLocalRole } from '../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../utils/read-auth-json'
import { createValidationError } from '../../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['manager', 'ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle ID' })
  }

  const input = vehiclePriceSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('inventory.proposeVehiclePrice', input.error, {
      amount: 'Enter a positive LKR amount with up to two decimal places.',
      reason: 'Enter a reason of up to 500 characters.',
      version: 'Reload the vehicle and try again.',
    })
  }

  const proposal = await proposeVehiclePrice(db, session.id, id.data, input.data)
  if (!proposal) {
    throw createError({ statusCode: 409, statusMessage: 'Vehicle or session changed. Reload and try again.' })
  }

  setResponseStatus(event, 201)
  return proposal
})
