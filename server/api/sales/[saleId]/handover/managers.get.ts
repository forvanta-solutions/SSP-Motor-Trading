import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { users } from '../../../../../database/schema/users'
import { requireLocalRole } from '../../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const managers = await db.select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.role, 'manager'), isNotNull(users.activatedAt), isNull(users.disabledAt)))
  return { managers }
})
