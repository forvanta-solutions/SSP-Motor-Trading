import { asc } from 'drizzle-orm'
import { z } from 'zod'
import { users } from '../../../../database/schema/users'
import { requireLocalInvitationAdmin } from '../../../utils/local-admin-invitation-request'

const pageSize = 25
const pageSchema = z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).pipe(z.number().max(100_000))

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalInvitationAdmin(event)
  const page = pageSchema.safeParse(getQuery(event).page ?? '1')

  if (!page.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid page number' })
  }

  const accounts = await db.select({
    id: users.id,
    name: users.name,
    username: users.username,
    email: users.email,
    role: users.role,
    activatedAt: users.activatedAt,
    disabledAt: users.disabledAt,
  }).from(users)
    .orderBy(asc(users.username), asc(users.id))
    .limit(pageSize + 1)
    .offset((page.data - 1) * pageSize)

  return {
    accounts: accounts.slice(0, pageSize).map(({ activatedAt, disabledAt, email, ...account }) => ({
      ...account,
      status: disabledAt !== null ? 'disabled' : activatedAt === null ? 'pending' : 'active',
      isTestAccount: email.endsWith('@example.test'),
    })),
    hasNextPage: accounts.length > pageSize,
  }
})
