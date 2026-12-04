import { homeHeroRevisionSchema } from '../../../../shared/validation/website-content'
import { createHomeSectionRevision } from '../../../services/website/home-section-content'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const input = homeHeroRevisionSchema.safeParse(await readAuthJson(event))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Enter a title and description' })
  const result = await createHomeSectionRevision(db, session.id, 'approach', input.data)
  if (!result) throw createError({ statusCode: 409, statusMessage: 'Could not save revision; reload and try again' })
  setResponseStatus(event, 201)
  return result
})
