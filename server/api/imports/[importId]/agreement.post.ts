import { z } from 'zod'
import { recordCustomerImportAgreement } from '../../../services/imports/record-customer-import-agreement'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

const maxBytes = 5_000_000
const importVersionSchema = z.string().regex(/^[1-9]\d*$/).transform(Number)
  .pipe(z.number().int().positive().max(Number.MAX_SAFE_INTEGER - 1))

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo'])
  const importId = z.uuid().safeParse(getRouterParam(event, 'importId'))
  const version = importVersionSchema.safeParse(getQuery(event).version)
  if (!importId.success || !version.success) {
    throw createError({ statusCode: 400, statusMessage: 'Provide a valid import ID and version' })
  }

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private storage unavailable' })

  if (getHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/pdf') {
    throw createError({ statusCode: 415, statusMessage: 'Expected an application/pdf body' })
  }
  const length = getHeader(event, 'content-length')
  if (length === undefined) {
    throw createError({ statusCode: 411, statusMessage: 'Content-Length required' })
  }
  if (!/^\d+$/.test(length) || Number(length) > maxBytes) {
    throw createError({ statusCode: 413, statusMessage: 'Agreement exceeds 5 MB' })
  }

  const bytes = await readRawBody(event, false)
  if (!bytes || bytes.length > maxBytes || bytes.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw createError({ statusCode: 400, statusMessage: 'Provide a PDF of up to 5 MB' })
  }

  const id = crypto.randomUUID()
  const objectKey = `customer-import-agreements/${id}.pdf`
  const cleanup = async () => {
    await bucket.delete(objectKey).catch(() => {
      console.warn('Import agreement upload cleanup failed', { id })
    })
  }

  try {
    await bucket.put(objectKey, bytes, { httpMetadata: { contentType: 'application/pdf' } })
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store the agreement' })
  }

  const agreement = await recordCustomerImportAgreement(db, session.id, {
    id, importId: importId.data, version: version.data, objectKey, sizeBytes: bytes.length,
  }).catch(() => {
    // A failed response can leave the D1 commit outcome unknown.
    console.warn('Import agreement submission could not be confirmed', { id })
    throw createError({ statusCode: 503, statusMessage: 'Could not confirm submission. Check before retrying.' })
  })
  if (!agreement) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'Customer import draft, version, or session is no longer eligible' })
  }

  setResponseStatus(event, 201)
  return agreement
})
