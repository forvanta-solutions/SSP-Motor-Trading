import { publishWebsiteRevisionSchema } from '../../../../shared/validation/website-content'
import { publishHomeSectionRevision } from '../../../services/website/home-section-content'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const input = publishWebsiteRevisionSchema.safeParse(await readAuthJson(event))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: 'Invalid revision ID' })
  if (!await publishHomeSectionRevision(db, session.id, 'approach', input.data.revisionId)) {
    throw createError({ statusCode: 409, statusMessage: 'Revision is unavailable or already published' })
  }
  setResponseStatus(event, 204)
  return null
})
