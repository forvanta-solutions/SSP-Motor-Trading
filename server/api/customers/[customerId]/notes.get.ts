import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { customerContactNotes as notes } from '../../../../database/schema/customer-contact-notes'
import { users } from '../../../../database/schema/users'
import { requireLocalRole } from '../../../utils/local-role-guard'

const pageSize = 25
const pageSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000))

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'customerId'))
  const page = pageSchema.safeParse(getQuery(event).page ?? '1')
  if (!id.success || !page.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid customer ID or page number' })
  }

  const rows = await db.select({
    id: notes.id,
    channel: notes.channel,
    note: notes.note,
    contactedAt: notes.contactedAt,
    recordedAt: notes.recordedAt,
    authorName: users.name,
  }).from(notes)
    .innerJoin(users, eq(notes.recordedBy, users.id))
    .where(eq(notes.customerId, id.data))
    .orderBy(desc(notes.contactedAt), desc(notes.id))
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  return { notes: rows.slice(0, pageSize), hasNextPage: rows.length > pageSize }
})
