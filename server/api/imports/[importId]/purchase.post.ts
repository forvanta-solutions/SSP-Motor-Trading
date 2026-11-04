import { z } from 'zod'
import { recordCompanyStockPurchaseSchema } from '../../../../shared/validation/vehicle-import'
import { recordCompanyStockPurchase } from '../../../services/imports/record-company-stock-purchase'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'importId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid import ID' })
  }

  const input = recordCompanyStockPurchaseSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('imports.recordPurchase', input.error, {
      version: 'Reload the import to get its current version.',
      purchaseDate: 'Enter a valid purchase date.',
      vehicle: 'Check the branch and vehicle identity fields.',
    })
  }

  if (Date.parse(`${input.data.purchaseDate}T00:00:00+05:30`) > Date.now()) {
    throw createError({ statusCode: 400, statusMessage: 'Purchase date cannot be in the future' })
  }

  const result = await recordCompanyStockPurchase(db, session.id, id.data, input.data).catch((error: unknown) => {
    let cause = error
    while (cause instanceof Error) {
      if (/UNIQUE constraint failed:[^\r\n]*vehicles_chassis_unique/i.test(cause.message)) {
        throw createError({ statusCode: 409, statusMessage: 'Chassis already registered' })
      }
      cause = cause.cause
    }
    throw error
  })
  if (!result) {
    throw createError({ statusCode: 409, statusMessage: 'Import, branch, or session is no longer eligible for purchase' })
  }

  return result
})
