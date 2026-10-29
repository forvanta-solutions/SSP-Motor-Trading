import { z } from 'zod'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

const linkSchema = z.strictObject({ customerId: z.uuid() })

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'enquiryId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid enquiry ID' })
  }

  const input = linkSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('enquiries.linkCustomer', input.error, {
      customerId: 'Select an existing customer.',
    })
  }

  const { customerId } = input.data
  const auditId = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client

  // Only the request that claims the unlinked enquiry creates an audit event.
  const [, updated] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events (id, entity_type, entity_id, action, actor_id, occurred_at)
      SELECT ?, 'enquiry', enquiries.id, 'link_customer', users.id, ?
      FROM enquiries
      JOIN customers ON customers.id = ? AND customers.archived_at IS NULL
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE enquiries.id = ? AND enquiries.customer_id IS NULL
        AND users.role IN ('ceo', 'manager', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(auditId, now, customerId, session.id, id.data, now, now),
    binding.prepare(`
      UPDATE enquiries SET customer_id = ?
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(customerId, auditId),
  ])

  if (updated.meta.changes !== 1) {
    throw createError({ statusCode: 409, statusMessage: 'Enquiry already linked or customer or session unavailable' })
  }

  setResponseStatus(event, 204)
  return null
})
