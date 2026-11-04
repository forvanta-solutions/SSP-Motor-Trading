import { z } from 'zod'
import { recordImportShipmentSchema } from '../../../../shared/validation/vehicle-import'
import { recordImportShipment } from '../../../services/imports/record-import-shipment'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  }

  const input = recordImportShipmentSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.recordShipment', input.error, {
      version: 'Reload the import to get its current version.',
      method: 'Select RoRo or container.',
      shipmentDate: 'Enter a valid shipment date.',
      notes: 'Enter notes of up to 500 characters.',
    })
  }

  if (Date.parse(`${input.data.shipmentDate}T00:00:00+05:30`) > Date.now()) {
    throw createError({ statusCode: 400, statusMessage: 'Shipment date cannot be in the future' })
  }

  const result = await recordImportShipment(db, session.id, id.data, input.data)
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Check Bill of Lading approval, shipment date, and import version' })
  }
  return result
})
