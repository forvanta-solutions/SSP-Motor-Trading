import { z } from 'zod'
import { customerContactNoteSchema } from '../../../../shared/validation/customer-contact-note'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'
import { createValidationError } from '../../../utils/validation-error'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'customerId'))
  if (!id.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid customer ID' })
  }

  const input = customerContactNoteSchema.safeParse(await readAuthJson(event))
  if (!input.success) {
    throw createValidationError('customers.appendContactNote', input.error, {
      channel: 'Enter a contact channel of up to 50 characters.',
      contactDate: 'Enter a valid contact date.',
      note: 'Enter a note of up to 500 characters.',
    })
  }

  const { channel, contactDate, note } = input.data
  const contactedAt = Date.parse(`${contactDate}T00:00:00+05:30`)
  const recordedAt = Date.now()
  if (contactedAt > recordedAt) {
    throw createError({ statusCode: 400, statusMessage: 'Contact date cannot be in the future' })
  }

  const noteId = crypto.randomUUID()
  const recorded = await db.$client.prepare(`
    INSERT INTO customer_contact_notes
      (id, customer_id, channel, note, contacted_at, recorded_at, recorded_by)
    SELECT ?, customers.id, ?, ?, ?, ?, users.id
    FROM customers
    JOIN user_sessions ON user_sessions.id = ?
    JOIN users ON users.id = user_sessions.user_id
    WHERE customers.id = ?
      AND users.role IN ('ceo', 'manager', 'staff')
      AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
      AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
      AND user_sessions.revoked_at IS NULL
      AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
  `).bind(noteId, channel, note, contactedAt, recordedAt, session.id, id.data, recordedAt, recordedAt).run()

  if (recorded.meta.changes !== 1) {
    throw createError({ statusCode: 409, statusMessage: 'Customer or session unavailable' })
  }

  setResponseStatus(event, 201)
  return { id: noteId }
})
