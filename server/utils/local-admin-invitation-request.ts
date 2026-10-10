import type { H3Event } from 'h3'
import { z } from 'zod'
import { requireLocalRole } from './local-role-guard'

const accountIdSchema = z.uuid()

export async function requireLocalInvitationAdmin(event: H3Event) {
  const { db, token } = await requireLocalRole(event, ['admin'], 'Admin access required')

  return { db, binding: db.$client, token }
}

export function requireInvitationAccountId(event: H3Event) {
  const result = accountIdSchema.safeParse(getRouterParam(event, 'userId'))

  if (!result.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid account ID' })
  }

  return result.data
}
