import { and, eq, isNotNull, isNull } from 'drizzle-orm'
import { users } from '../../../database/schema/users'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const representatives = await db.select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.role, 'representative'), isNotNull(users.activatedAt), isNull(users.disabledAt)))
  return { representatives }
})
