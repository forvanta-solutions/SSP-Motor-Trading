import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { enquiries } from '../../../../database/schema/enquiries'
import { enquiryStatusEvents } from '../../../../database/schema/enquiry-status-events'
import { users } from '../../../../database/schema/users'
import { requireLocalRole } from '../../../utils/local-role-guard'

const pageSize = 25
const pageSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000))

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'enquiryId'))
  const page = pageSchema.safeParse(getQuery(event).page ?? '1')
  if (!id.success || !page.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid enquiry ID or page number' })
  }

  const enquiry = await db.select({ id: enquiries.id }).from(enquiries)
    .where(eq(enquiries.id, id.data)).get()
  if (!enquiry) {
    throw createError({ statusCode: 404, statusMessage: 'Enquiry not found' })
  }

  const rows = await db.select({
    version: enquiryStatusEvents.version,
    status: enquiryStatusEvents.status,
    recordedAt: enquiryStatusEvents.recordedAt,
    authorName: users.name,
  }).from(enquiryStatusEvents)
    .innerJoin(users, eq(users.id, enquiryStatusEvents.recordedBy))
    .where(eq(enquiryStatusEvents.enquiryId, enquiry.id))
    .orderBy(desc(enquiryStatusEvents.version))
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  return { events: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
