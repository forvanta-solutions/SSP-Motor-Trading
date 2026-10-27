import { desc, sql } from 'drizzle-orm'
import { z } from 'zod'
import { enquiries } from '../../../database/schema/enquiries'
import { enquiryStatusEvents } from '../../../database/schema/enquiry-status-events'
import type { EnquiryInboxPage } from '../../../shared/types/enquiry-inbox'
import { requireLocalRole } from '../../utils/local-role-guard'

const pageSize = 25
const pageSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000))

export default defineEventHandler(async (event): Promise<EnquiryInboxPage> => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const page = pageSchema.safeParse(getQuery(event).page ?? '1')
  if (!page.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid page number' })
  }

  const rows = await db.select({
    id: enquiries.id,
    reference: enquiries.reference,
    channel: enquiries.channel,
    name: enquiries.name,
    createdAt: enquiries.createdAt,
    status: sql<string>`coalesce((
      select history.status from ${enquiryStatusEvents} as history
      where history.enquiry_id = enquiries.id
      order by history.version desc limit 1
    ), 'new')`,
  }).from(enquiries)
    .orderBy(desc(enquiries.createdAt), desc(enquiries.id))
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  return { enquiries: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
