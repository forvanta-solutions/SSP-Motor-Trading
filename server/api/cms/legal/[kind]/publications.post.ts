import { legalContentKindSchema, publishLegalContentSchema } from '../../../../../shared/validation/legal-content'
import { publishLegalContentRevision } from '../../../../services/website/legal-content'
import { requireLocalRole } from '../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const kind = legalContentKindSchema.safeParse(getRouterParam(event, 'kind'))
  const input = publishLegalContentSchema.safeParse(await readAuthJson(event))
  if (!kind.success || !input.success) throw createError({ statusCode: 400, statusMessage: 'Invalid publication request' })
  if (!await publishLegalContentRevision(db, session.id, kind.data, input.data.revisionId)) {
    throw createError({ statusCode: 409, statusMessage: 'Revision is unavailable or already published' })
  }
  setResponseStatus(event, 204)
  return null
})
