import { z } from 'zod'
import { recordSaleAgreement } from '../../../services/sales/record-sale-agreement'
import { readPrivatePdf } from '../../../utils/read-private-pdf'
import { requireLocalRole } from '../../../utils/local-role-guard'

interface PrivateBucket {
  put: (key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (key: string) => Promise<void>
}

const versionSchema = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER - 1))
const uploadSchema = z.object({
  saleVersion: versionSchema.refine(version => version > 0),
  previousUploadVersion: versionSchema,
  signedDate: z.iso.date(),
  finalBalanceDueDate: z.iso.date(),
})

export default defineEventHandler(async (event) => {
  const { db, session } = await requireLocalRole(event, ['ceo', 'manager'])
  const saleId = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  const input = uploadSchema.safeParse(getQuery(event))
  if (!saleId.success || !input.success) {
    throw createError({ statusCode: 400, statusMessage: 'Provide a valid sale ID, agreement version, and signing date' })
  }
  const signedAt = Date.parse(`${input.data.signedDate}T00:00:00+05:30`)
  if (signedAt > Date.now()) throw createError({ statusCode: 400, statusMessage: 'Signing date cannot be in the future' })
  if (input.data.finalBalanceDueDate < input.data.signedDate) {
    throw createError({ statusCode: 400, statusMessage: 'Final-balance due date must be on or after signing' })
  }

  const bucket = (event.context.cloudflare?.env as { PRIVATE_FILES?: PrivateBucket } | undefined)?.PRIVATE_FILES
  if (!bucket) throw createError({ statusCode: 503, statusMessage: 'Private storage unavailable' })
  const bytes = await readPrivatePdf(event)
  const id = crypto.randomUUID()
  const objectKey = `sale-agreements/${id}.pdf`
  const cleanup = async () => {
    await bucket.delete(objectKey).catch(() => console.warn('Sale agreement cleanup failed', { id }))
  }

  try {
    await bucket.put(objectKey, bytes, { httpMetadata: { contentType: 'application/pdf' } })
  } catch {
    await cleanup()
    throw createError({ statusCode: 503, statusMessage: 'Could not store the sale agreement' })
  }
  const agreement = await recordSaleAgreement(db, session.id, {
    id, saleId: saleId.data, saleVersion: input.data.saleVersion, previousUploadVersion: input.data.previousUploadVersion,
    signedAt, finalBalanceDueDate: input.data.finalBalanceDueDate, objectKey, sizeBytes: bytes.length,
  }).catch(() => {
    // Preserve the file if the D1 commit outcome is unknown.
    console.warn('Sale agreement submission could not be confirmed', { id })
    throw createError({ statusCode: 503, statusMessage: 'Could not confirm submission. Check before retrying.' })
  })
  if (!agreement) {
    await cleanup()
    throw createError({ statusCode: 409, statusMessage: 'Sale draft or agreement version is no longer eligible' })
  }
  setResponseStatus(event, 201)
  return agreement
})
