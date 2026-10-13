import { asc } from 'drizzle-orm'
import { branches } from '../../../database/schema/branches'
import { requireLocalRole } from '../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])

  return db.select({ id: branches.id, name: branches.name }).from(branches)
    .orderBy(asc(branches.name), asc(branches.id))
})
