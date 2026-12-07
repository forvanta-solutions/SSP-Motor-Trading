import { legalContentKindSchema, legalContentRevisionSchema } from '../../../../../shared/validation/legal-content'
import { createLegalContentRevision } from '../../../../services/website/legal-content'
import { requireLocalRole } from '../../../../utils/local-role-guard'
import { readAuthJson } from '../../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const kind = legalContentKindSchema.safeParse(getRouterParam(event, 'kind'))
  const input = legalContentRevisionSchema.safeParse(await readAuthJson(event, 200_000))
  if (!kind.success || !input.success) throw createError({ statusCode: 400, statusMessage: 'Enter valid content' })
  const result = await createLegalContentRevision(db, session.id, kind.data, input.data.body)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Could not save revision; reload and try again' })
  setResponseStatus(event, 201)
  return result
})
