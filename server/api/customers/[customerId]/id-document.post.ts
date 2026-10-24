import { z } from 'zod'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

const maxBytes = 5_000_000

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager', 'staff'])
  const customerId = z.uuid().safeParse(getRouterParam(event, 'customerId'))
  if (!customerId.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid customer ID' })
  }

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) {
    throw createError({ statusCode: 503, statusMessage: 'Private storage unavailable' })
  }
  if (getHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/pdf') {
    throw createError({ statusCode: 415, statusMessage: 'Expected an application/pdf body' })
  }
  const length = getHeader(event, 'content-length')
  if (length === undefined) {
    throw createError({ statusCode: 411, statusMessage: 'Content-Length required' })
  }
  if (!/^\d+$/.test(length) || Number(length) > maxBytes) {
    throw createError({ statusCode: 413, statusMessage: 'Document exceeds 5 MB' })
  }

  const bytes = await readRawBody(event, false)
  if (!bytes || bytes.length > maxBytes || bytes.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw createError({ statusCode: 400, statusMessage: 'Provide a PDF of up to 5 MB' })
  }

  const documentId = crypto.randomUUID()
  const key = `customer-id-documents/${documentId}.pdf`
  const cleanup = async () => {
    await bucket.delete(key).catch(() => {
      console.warn('Customer ID upload cleanup failed', { documentId })
    })
  }

  try {
    await bucket.put(key, bytes, { httpMetadata: { contentType: 'application/pdf' } })
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store ID document' })
  }

  const now = Date.now()
  const binding = db.$client
  const [recorded] = await binding.batch([
    binding.prepare(`
      INSERT INTO customer_id_documents
        (id, customer_id, version, object_key, size_bytes, submitted_by, submitted_at)
      SELECT ?, customers.id, COALESCE((
        SELECT MAX(version) FROM customer_id_documents WHERE customer_id = customers.id
      ), 0) + 1, ?, ?, users.id, ?
      FROM customers
      JOIN user_sessions ON user_sessions.id = ?
      JOIN users ON users.id = user_sessions.user_id
      WHERE customers.id = ?
        AND users.role IN ('ceo', 'manager', 'staff')
        AND (users.role <> 'ceo' OR user_sessions.mfa_verified_at IS NOT NULL)
        AND users.activated_at IS NOT NULL AND users.disabled_at IS NULL
        AND user_sessions.revoked_at IS NULL
        AND user_sessions.created_at <= ? AND user_sessions.expires_at > ?
    `).bind(documentId, key, bytes.length, now, session.id, customerId.data, now, now),
    binding.prepare(`
      INSERT INTO business_audit_events
        (id, entity_type, entity_id, action, actor_id, occurred_at, resulting_version)
      SELECT ?, 'customer', customer_id, 'submit_id_document', submitted_by, submitted_at, version
      FROM customer_id_documents WHERE id = ?
    `).bind(crypto.randomUUID(), documentId),
  ]).catch(() => {
    // Keep the object if D1 may already have committed its metadata.
    console.warn('Customer ID submission could not be confirmed', { documentId })
    throw createError({ statusCode: 503, statusMessage: 'Could not confirm submission. Check before retrying.' })
  })

  if (recorded.meta.changes !== 1) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'Customer or session unavailable' })
  }

  setResponseStatus(event, 201)
  return { submitted: true }
})
