import { z } from 'zod'
import { vehiclePriceSchema } from '../../../../../shared/validation/vehicle-price'
import { setVehiclePrice } from '../../../../services/inventory/set-vehicle-price'
import { requireLocalRole } from '../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../utils/read-auth-json'
import { createValidationError } from '../../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle ID' })
  }

  const input = vehiclePriceSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('inventory.setVehiclePrice', input.error, {
      amount: 'Enter a positive LKR amount with up to two decimal places.',
      reason: 'Enter a reason of up to 500 characters.',
      version: 'Reload the vehicle and try again.',
    })
  }

  const price = await setVehiclePrice(db, session.id, id.data, input.data)
  if (!price) {
    throw createError({ statusCode: 409, statusMessage: 'Vehicle or session changed. Reload and try again.' })
  }

  setResponseStatus(event, 201)
  return price
})
