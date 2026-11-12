import { z } from 'zod'
import { captureQuotationDocument } from '../../../services/quotations/capture-quotation-document'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

const snapshotSchema = z.strictObject({ revision: z.number().int().positive() })

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'quotationId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid quotation ID' })
  }
  const input = snapshotSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('quotations.captureDocumentSnapshot', input.error, {
      revision: 'Reload the quotation to get its current approved revision.',
    })
  }

  const snapshot = await captureQuotationDocument(db, session.id, id.data, input.data.revision)
  if (!snapshot) {
    throw createError({ statusCode: 409, statusMessage: 'An active approved revision without a document snapshot is required' })
  }
  setResponseStatus(event, 201)
  return snapshot
})
