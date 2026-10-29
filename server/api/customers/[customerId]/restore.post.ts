import { z } from 'zod'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

const restoreSchema = z.strictObject({
  version: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER - 1),
  reason: z.string().trim().min(1).max(500),
})

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const id = z.uuid().safeParse(getRouterParam(event, 'customerId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid customer ID' })
  }

  const input = restoreSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('customers.restore', input.error, {
      version: 'Reload the customer and try again.',
      reason: 'Enter a reason of up to 500 characters.',
    })
  }

  const { version, reason } = input.data
  const auditId = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [, updated] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, reason, previous_version, resulting_version)
      SELECT ?, 'customer', customers.id, 'restore', users.id, ?, ?, customers.version, customers.version + 1
      FROM customers
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE customers.id = ? AND customers.version = ? AND customers.archived_at IS NOT NULL
        AND users.role = 'ceo'
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.mfa_verified_at IS NOT NULL AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(auditId, now, reason, session.id, id.data, version, now, now),
    binding.prepare(`
      UPDATE customers SET archived_at = NULL, version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(auditId),
  ])

  if (updated.meta.changes !== 1) {
    throw createError({ statusCode: 409, statusMessage: 'Customer or session changed, or customer is already active' })
  }

  return { version: version + 1, archived: false }
})
