import { z } from 'zod'
import { requireLocalRole } from '../../../../utils/local-role-guard'

interface AuctionSheetBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

const maxBytes = 5_000_000
const versionSchema = z.string().regex(/^[1-9]\d{0,15}$/).transform(Number)
  .pipe(z.number().int().max(Number.MAX_SAFE_INTEGER - 1))

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'staff'])
  const vehicleId = z.uuid().safeParse(getRouterParam(event, 'vehicleId'))
  const version = versionSchema.safeParse(getQuery(event).version)
  if (!vehicleId.success || !version.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid vehicle ID or version' })
  }

  const env = event.context.cloudflare?.env as { PRIVATE_FILES?: AuctionSheetBucket } | undefined
  const bucket = env?.PRIVATE_FILES
  if (!bucket) {
    throw createError({ statusCode: 503, statusMessage: 'Auction sheet storage unavailable' })
  }

  if (getHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/pdf') {
    throw createError({ statusCode: 415, statusMessage: 'Upload a PDF auction sheet' })
  }
  const length = getHeader(event, 'content-length')
  if (length === undefined) {
    throw createError({ statusCode: 411, statusMessage: 'Content-Length required' })
  }
  if (!/^\d+$/.test(length) || Number(length) > maxBytes) {
    throw createError({ statusCode: 413, statusMessage: 'Auction sheet exceeds 5 MB' })
  }

  const bytes = await readRawBody(event, false)
  if (!bytes || bytes.length > maxBytes || bytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw createError({ statusCode: 400, statusMessage: 'Provide a PDF of up to 5 MB' })
  }

  const auditId = crypto.randomUUID()
  const key = `vehicles/${vehicleId.data}/auction-sheets/${auditId}.pdf`
  const cleanup = async () => {
    await bucket.delete(key).catch(() => {
      console.warn('Auction sheet cleanup failed', { auditId })
    })
  }
  try {
    await bucket.put(key, bytes, { httpMetadata: { contentType: 'application/pdf' } })
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store auction sheet' })
  }

  const now = Date.now()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, previous_version, resulting_version)
      SELECT ?, 'vehicle', vehicles.id, 'attach_auction_sheet', users.id, ?, vehicles.version, vehicles.version + 1
      FROM vehicles
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE vehicles.id = ? AND vehicles.version = ?
        AND users.role IN ('ceo', 'staff')
        AND (users.role = 'staff' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(auditId, now, session.id, vehicleId.data, version.data, now, now),
    binding.prepare(`
      UPDATE vehicles SET auction_sheet_object_key = ?, version = version + 1
      WHERE id = (SELECT entity_id FROM business_audit_events WHERE id = ?)
    `).bind(key, auditId),
  ]).catch(() => {
    console.warn('Auction sheet attachment could not be confirmed', { auditId })
    throw createError({ statusCode: 503, statusMessage: 'Could not confirm attachment. Reload before retrying.' })
  })

  if (recorded.meta.changes !== 1) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'Vehicle or session changed. Reload and try again.' })
  }

  setResponseStatus(event, 201)
  return { version: version.data + 1 }
})
