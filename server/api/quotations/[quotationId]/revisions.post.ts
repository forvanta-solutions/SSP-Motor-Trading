import { z } from 'zod'
import { createQuotationDraftSchema } from '../../../../shared/validation/quotation'
import { createQuotationRevision } from '../../../services/quotations/create-quotation-revision'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'quotationId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid quotation ID' })
  }
  const schema = z.strictObject({
    previousRevision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1),
    draft: createQuotationDraftSchema(),
  })
  const input = schema.safeParse(await readAuthJson(event, 56_000))
  if (!input.success) {
    throw createValidationError('quotations.createRevision', input.error, {
      previousRevision: 'Reload the quotation to get its current revision.',
      draft: 'Check the revised offer, validity date, and payment plan.',
    })
  }

  const revision = await createQuotationRevision(db, session.id, id.data, input.data.previousRevision, input.data.draft)
  if (!revision) {
    throw createError({ statusCode: 409, statusMessage: 'Check the current quotation revision, customer, and vehicle' })
  }
  setResponseStatus(event, 201)
  return revision
})
