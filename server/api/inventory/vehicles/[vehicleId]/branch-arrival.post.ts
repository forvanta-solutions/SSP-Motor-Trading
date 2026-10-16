import { z } from 'zod'
import { recordBranchArrival } from '../../../../services/inventory/record-branch-arrival'
import { requireLocalRole } from '../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../utils/read-auth-json'
import { createValidationError } from '../../../../utils/validation-error'

const arrivalSchema = z.strictObject({
  version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
  arrivalDate: z.iso.date(),
})

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle ID' })
  }

  const input = arrivalSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('inventory.recordBranchArrival', input.error, {
      arrivalDate: 'Enter a valid arrival date.',
      version: 'Reload the vehicle and try again.',
    })
  }

  const { arrivalDate, version } = input.data
  const arrivedAt = Date.parse(`${arrivalDate}T00:00:00+05:30`)
  if (arrivedAt > Date.now()) {
    throw createError({ statusCode: 400, statusMessage: 'Arrival date cannot be in the future' })
  }

  if (!await recordBranchArrival(db, session.userId, id.data, version, arrivedAt)) {
    throw createError({ statusCode: 409, statusMessage: 'Vehicle unavailable, changed, or already marked as arrived' })
  }

  return { branchArrivedAt: arrivedAt, version: version + 1 }
})
