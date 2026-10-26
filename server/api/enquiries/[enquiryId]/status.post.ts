import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { enquiryStatusEvents } from '../../../../database/schema/enquiry-status-events'
import { canChangeEnquiryStatus, enquiryStatusChangeSchema } from '../../../../shared/validation/enquiry-status'
import { requireLocalRole } from '../../../utils/local-role-guard'
import { readAuthJson } from '../../../utils/read-auth-json'

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const id = z.uuid().safeParse(getRouterParam(event, 'enquiryId'))
  const input = enquiryStatusChangeSchema.safeParse(await readAuthJson(event))
  if (!id.success || !input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid enquiry status request' })
  }

  const { version, status } = input.data
  const current = await db.select({ version: enquiryStatusEvents.version, status: enquiryStatusEvents.status })
    .from(enquiryStatusEvents).where(eq(enquiryStatusEvents.enquiryId, id.data))
    .orderBy(desc(enquiryStatusEvents.version)).get()

  if (version !== (current?.version ?? 0) || !canChangeEnquiryStatus(current?.status ?? 'new', status)) {
    throw createError({ statusCode: 409, statusMessage: 'Status changed or transition unavailable. Reload the enquiry.' })
  }

  const now = Date.now()
  const result = await db.$client.prepare(`
    INSERT INTO enquiry_status_events (id, enquiry_id, version, status, recorded_by, recorded_at)
    SELECT ?, enquiries.id, ?, ?, users.id, ?
    FROM enquiries
    JOIN user_sessions ON user_sessions.id = ?
    JOIN users ON users.id = user_sessions.user_id
    WHERE enquiries.id = ?
      AND COALESCE((SELECT MAX(version) FROM enquiry_status_events WHERE enquiry_id = enquiries.id), 0) = ?
      AND users.role IN ('ceo', 'manager', 'staff')
      AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
      AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
      AND user_sessions.revoked_at IS NULL
      AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
  `).bind(crypto.randomUUID(), version + 1, status, now, session.id, id.data, version, now, now).run()

  if (result.meta.changes !== 1) {
    throw createError({ statusCode: 409, statusMessage: 'Enquiry or session changed. Reload and try again.' })
  }

  setResponseStatus(event, 201)
  return { version: version + 1, status }
})
