import { z } from 'zod'
import { setVehiclePublication } from '../../../../services/inventory/set-vehicle-publication'
import { requireLocalRole } from '../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../utils/read-auth-json'
import { createValidationError } from '../../../../utils/validation-error'

const publicationSchema = z.strictObject({
  action: z.enum(['publish', 'unpublish']),
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
})

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle ID' })
  }

  const input = publicationSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('inventory.setPublication', input.error, {
      action: 'Choose whether to publish or unpublish.',
      version: 'Reload the vehicle and try again.',
    })
  }

  const result = await setVehiclePublication(db, session.id, id.data, input.data.version, input.data.action)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Publication unavailable. Reload and check the current state and approved price.' })
  }

  return result
})
