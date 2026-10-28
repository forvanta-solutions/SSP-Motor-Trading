import { z } from 'zod'
import { customerContactEditSchema } from '../../../../shared/validation/customer-identity'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'customerId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid customer ID' })
  }

  const input = customerContactEditSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('customers.editContact', input.error, {
      name: 'Enter a name of up to 150 characters.',
      phone: 'Enter a valid phone number.',
      email: 'Enter a valid email address.',
      address: 'Enter an address of up to 500 characters.',
      version: 'Reload the customer and try again.',
    })
  }

  const { name, phone, email, address, version } = input.data
  const auditId = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [, updated] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, previous_version, resulting_version)
      SELECT ?, 'customer', customers.id, 'edit_contact', users.id, ?, customers.version, customers.version + 1
      FROM customers
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE customers.id = ? AND customers.version = ?
        AND users.role IN ('ceo', 'manager', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(auditId, now, session.id, id.data, version, now, now),
    binding.prepare(`
      UPDATE customers
      SET name = ?, phone = ?, email = ?,
        address = CASE WHEN ? THEN ? ELSE address END, version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(name, phone, email, address === undefined ? 0 : 1, address ?? null, auditId),
  ]).catch((error: unknown) => {
    let cause = error
    while (cause instanceof Error) {
      if (/UNIQUE constraint failed:\s*(?:customers\.phone|index ['"]customers_email_unique['"])(?![\w.])/i.test(cause.message)) {
        throw createError({ statusCode: 409, statusMessage: 'Phone or email already registered' })
      }
      cause = cause.cause
    }

    const correlationId = crypto.randomUUID()
    console.error('Customer contact edit failed', { correlationId })
    throw createError({ statusCode: 500, statusMessage: 'Customer contact edit failed', data: { correlationId } })
  })

  if (updated.meta.changes !== 1) {
    throw createError({ statusCode: 409, statusMessage: 'Customer or session changed. Reload and try again.' })
  }

  return { version: version + 1 }
})
