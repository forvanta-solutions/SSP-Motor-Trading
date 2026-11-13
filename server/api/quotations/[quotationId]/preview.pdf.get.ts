import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { quotationDocumentSnapshots } from '../../../../database/schema/quotation-document-snapshots'
import { quotationRevisions } from '../../../../database/schema/quotation-revisions'
import { QuotationPreviewFontError, quotationPreviewSnapshotSchema, renderQuotationPreview } from '../../../services/quotations/render-quotation-preview'
import { requireLocalRole } from '../../../utils/local-role-guard'

const revisionSchema = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().positive())

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const quotationId = z.uuid().safeParse(getRouterParam(event, 'quotationId'))
  const revision = revisionSchema.safeParse(getQuery(event).revision)
  if (!quotationId.success || !revision.success) {
    throw createError({ statusCode: 400, statusMessage: 'Provide a valid quotation ID and revision' })
  }

  const snapshot = await db.select({ payload: quotationDocumentSnapshots.payload })
    .from(quotationDocumentSnapshots)
    .innerJoin(quotationRevisions, eq(quotationRevisions.id, quotationDocumentSnapshots.revisionId))
    .where(and(eq(quotationRevisions.quotationId, quotationId.data), eq(quotationRevisions.revision, revision.data)))
    .get()
  if (!snapshot) throw createError({ statusCode: 404, statusMessage: 'Quotation preview snapshot not found' })

  const input = quotationPreviewSnapshotSchema.safeParse(JSON.parse(snapshot.payload))
  if (!input.success) throw createError({ statusCode: 500, statusMessage: 'Quotation snapshot cannot be rendered' })

  try {
    const bytes = await renderQuotationPreview(input.data)
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${input.data.reference}-r${revision.data}-preview.pdf"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error: unknown) {
    if (error instanceof QuotationPreviewFontError) {
      throw createError({ statusCode: 422, statusMessage: error.message })
    }
    throw error
  }
})
