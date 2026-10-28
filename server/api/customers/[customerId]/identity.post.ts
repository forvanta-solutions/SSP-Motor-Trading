import { z } from 'zod'
import { customerIdentityEditSchema } from '../../../../shared/validation/customer-identity'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'customerId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid customer ID' })
  }

  const input = customerIdentityEditSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('customers.editIdentity', input.error, {
      identityType: 'Select NIC or passport.',
      identityNumber: 'Enter an identity number of up to 64 characters.',
      version: 'Reload the customer and try again.',
    })
  }

  const { identityType, identityNumber, version } = input.data
  const auditId = crypto.randomUUID()
  const now = Date.now()
  const binding = db.$client
  const [, updated] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, previous_version, resulting_version)
      SELECT ?, 'customer', customers.id, 'edit_identity', users.id, ?, customers.version, customers.version + 1
      FROM customers
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE customers.id = ? AND customers.version = ?
        AND users.role IN ('ceo', 'manager')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(auditId, now, session.id, id.data, version, now, now),
    binding.prepare(`
      UPDATE customers
      SET identity_type = ?, identity_number = ?, version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(identityType, identityNumber, auditId),
  ]).catch((error: unknown) => {
    let cause = error
    while (cause instanceof Error) {
      if (/UNIQUE constraint failed:\s*index ['"]customers_identity_unique['"](?![\w.])/i.test(cause.message)) {
        throw createError({ statusCode: 409, statusMessage: 'Identity already registered' })
      }
      cause = cause.cause
    }

    const correlationId = crypto.randomUUID()
    console.error('Customer identity edit failed', { correlationId })
    throw createError({ statusCode: 500, statusMessage: 'Customer identity edit failed', data: { correlationId } })
  })

  if (updated.meta.changes !== 1) {
    throw createError({ statusCode: 409, statusMessage: 'Customer or session changed. Reload and try again.' })
  }

  return { version: version + 1 }
})
