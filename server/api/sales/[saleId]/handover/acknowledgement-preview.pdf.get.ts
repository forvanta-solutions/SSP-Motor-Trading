import { z } from 'zod'
import { DocumentPreviewFontError } from '../../../../services/documents/create-document-preview'
import { findHandoverAcknowledgementPreview } from '../../../../services/sales/find-handover-acknowledgement-preview'
import { renderHandoverAcknowledgementPreview } from '../../../../services/sales/render-handover-acknowledgement-preview'
import { requireLocalRole } from '../../../../utils/local-role-guard'

export default defineEventHandler(async (event) => {
  const { db } = await requireLocalRole(event, ['ceo', 'manager'])
  const id = z.uuid().safeParse(getRouterParam(event, 'saleId'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid sale ID' })
  const preview = await findHandoverAcknowledgementPreview(db, id.data)
  if (!preview) throw createError({ statusCode: 404, statusMessage: 'Completed handover not found' })
  try {
    const bytes = await renderHandoverAcknowledgementPreview(preview)
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="handover-${preview.reference}-preview.pdf"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error: unknown) {
    if (error instanceof DocumentPreviewFontError) {
      throw createError({ statusCode: 422, statusMessage: error.message })
    }
    throw error
  }
})
